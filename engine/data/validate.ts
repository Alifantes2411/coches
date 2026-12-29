/** Comprobación de los datos al cargar: mejor un error claro aquí que un NaN dentro del tick. */
import type { CarData, TrackData } from './schema.ts';

function check(id: string, rules: Record<string, boolean>): void {
  const bad = Object.keys(rules).filter(k => !rules[k]);
  if (bad.length) throw new Error(`Datos no válidos en "${id}": ${bad.join('; ')}`);
}
const rising = (p: readonly (readonly [number, number])[]): boolean => p.every((q, i) => !i || q[0] > p[i - 1][0]);

export function validateCar(c: CarData): void {
  const g = c.gearbox, e = c.engine, electric = c.stock.engine.startsWith('Electric');
  check(c.id, {
    'masa entre 300 y 5000 kg': c.mass > 300 && c.mass < 5000,
    'reparto delantero entre 0,3 y 0,7': c.frontWeight > 0.3 && c.frontWeight < 0.7,
    'altura del CdG entre 0,2 y 1,2 m': c.cgHeight > 0.2 && c.cgHeight < 1.2,
    'potencia y par positivos': e.baseHorsepower > 0 && e.baseTorqueNm > 0,
    'cilindrada (0 solo en eléctricos)': electric ? e.displacementL === 0 : e.displacementL > 0.5 && e.displacementL < 9,
    'par máximo antes que potencia máxima y antes que el corte': (e.peakTorqueRpm ?? 0) <= (e.peakPowerRpm ?? 1e5) && (e.peakPowerRpm ?? 0) < (e.limiterRpm ?? 1e5),
    'relaciones de cambio': !!(g.kmhPer1000?.length || (g.ratios?.length && g.final)),
    'ayudas de serie indicadas': !!c.aids && [c.aids.abs, c.aids.tractionControl, c.aids.stabilityControl].every(a => typeof a === 'boolean'),
    'masa no suspendida menor que la total': 2 * (c.front.unsprungMass + c.rear.unsprungMass) < c.mass * 0.4,
  });
}
export function validateTyre(t: { name: string; shapeX: number; shapeY: number; curvatureX: number; curvatureY: number; relaxationX: number; relaxationY: number }): void {
  check(t.name, {
    'C > 1 (la curva tiene pico)': t.shapeX > 1 && t.shapeY > 1,
    'E < 1': t.curvatureX < 1 && t.curvatureY < 1,
    'longitudes de relajación positivas': t.relaxationX > 0 && t.relaxationY > 0,
  });
}
export function validateTrack(t: TrackData): void {
  check(t.id, { 'al menos 3 vértices': (t.path ?? t.corners).length >= 3, 'perfil de alturas de 0 a 1': rising(t.elevation) && t.elevation[0][0] === 0 && t.elevation.at(-1)![0] === 1, 'tramos de tierra dentro de la vuelta': (t.dirt ?? []).every(([a, b]) => a >= 0 && a < b && b <= 1), 'túneles y puentes dentro de la vuelta y lejos de la meta': [...(t.tunnels ?? []), ...(t.bridges ?? [])].every(([a, b]) => a > 0.02 && a < b && b < 0.97) });
}
