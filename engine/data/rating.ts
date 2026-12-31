/** Puntos de Rendimiento: resumen de un montaje en un número, calculado solo con los parámetros ya ensamblados. */
import { GRAVITY, lerp, smoothstep } from '../physics/math/scalar.ts';
import type { VehicleParams } from '../physics/types.ts';
import { assemble } from './assembly.ts';
import { type Build, COMPONENTS, type PartIds, type Slot, SLOTS, type TyrePart, optionsFor, partIds } from './components.ts';
import assembly from './components/assembly.json' with { type: 'json' };
import type { CarData } from './schema.ts';

const PR = assembly.assembly_formulas.rating;
export type Factor = keyof typeof PR.reference;

/** Magnitudes físicas que entran en la fórmula. */
export function ratingFactors(p: VehicleParams): Record<Factor, number> {
  const e = p.engine, r = p.gearbox.ratios, load = p.mass * GRAVITY, share = p.cgToFront / p.wheelbase; // share: peso atrás
  const power = (w: number): number => e.torque.at(w) * w;
  let best = 0; for (let i = 1; i <= 100; i++) best = Math.max(best, power(e.limiter * i / 100));
  // potencia media que queda al alcance de la mano: del régimen al que se cae al cambiar hasta el corte
  let used = 0, n = 0;
  for (let g = 0; g < Math.max(1, r.length - 1); g++) { const low = r.length > 1 ? r[g + 1] / r[g] : 0.3; for (let i = 0; i <= 20; i++) { used += power(e.limiter * 0.985 * lerp(low, 1, i / 20)) / best; n++; } }
  const tyre = (p.front.tyre.muY + p.rear.tyre.muY) / 2, long = (p.front.tyre.muX + p.rear.tyre.muX) / 2, nominal = (p.front.tyre.nominalLoad + p.rear.tyre.nominalLoad) / 2;
  const loaded = 1 - p.front.tyre.loadSensitivity * (load / 4 / nominal - 1), radius = (p.front.wheelRadius + p.rear.wheelRadius) / 2;
  const driven = p.drive === 'AWD' ? 1 : p.drive === 'RWD' ? share + 0.05 : 1 - share - 0.05; // al acelerar el peso va atrás
  const diff = p.drive === 'RWD' ? p.rearDiff : p.frontDiff, lock = diff.type === 'locked' ? 1 : diff.type === 'lsd' ? diff.powerLock + diff.preload / 400 : 0;
  const f = p.brakes.fade, hot = (a: number): number => 1 - f.loss[a] * smoothstep(f.start[a], f.full[a], PR.hotBrakeC[a]);
  const kept = p.brakes.frontBias * hot(0) + (1 - p.brakes.frontBias) * hot(1); // fuerza que queda con los frenos calientes
  return {
    powerToWeight: best / p.mass, // W/kg
    usablePower: used / n,
    lateralGrip: tyre * loaded,
    braking: Math.min(long * loaded, p.brakes.torque / (load * radius)) * kept, // g
    traction: long * loaded * driven * (0.8 + 0.2 * Math.min(1, 2 * lock)), // g
    stability: (p.front.track + p.rear.track) / 2 / (2 * p.cgHeight),
    shiftSpeed: 1 / (1 + p.gearbox.shiftTime),
    response: 1 / (1 + e.response * e.laggedShare),
  };
}

export function ratingOf(p: VehicleParams): number {
  const f = ratingFactors(p); let index = 0;
  for (const k of Object.keys(PR.reference) as Factor[]) index += PR.weights[k] * Math.log(f[k] / PR.reference[k]);
  // la potencia que las ruedas no pueden pasar al suelo cuenta menos
  index -= PR.wheelspin * Math.max(0, Math.log(f.powerToWeight / PR.wheelspinSpeed / (f.traction * GRAVITY))) ** 2;
  return Math.round(PR.base * Math.exp(index));
}

export const buildRating = (c: CarData, build?: Build): number => ratingOf(assemble(c, build));

/** Gomas que un rival no monta por su cuenta: las de fuera del asfalto, nunca; las slick, solo si tú las llevas. */
function special(id: string, start: Build): boolean { const t = COMPONENTS[id] as TyrePart; return (t.surfaceGrip.grass ?? 1) > 1.1 || t.wetGrip > 1 /* las de lluvia y las cadenas se ponen por el tiempo, no por correr más */ || (t.gripLat > 1.2 && start.parts?.tyres !== id); }

/** Huecos en los que solo hay piezas de última hora: no entran en el primer intento. */
const LATE_SLOTS: Slot[] = ['internals', 'camshaft', 'cooling', 'clutch'];

/** Mejora un coche pieza a pieza hasta acercarse a `target` PR. Nunca baja de la serie. `order` desempata para que cada rival elija distinto. Primero lo intenta con las piezas corrientes; las `late`, solo si con ellas no llega. */
export function matchBuild(c: CarData, target: number, order = 0, start: Build = {}): Build {
  const near = match(c, target, order, start, false); if (target - buildRating(c, near) <= 4) return near;
  const more = match(c, target, order, start, true); return Math.abs(buildRating(c, more) - target) < Math.abs(buildRating(c, near) - target) ? more : near;
}
function match(c: CarData, target: number, order: number, start: Build, late: boolean): Build {
  const parts: Partial<PartIds> = {}, stock = partIds(c), free = SLOTS.filter(s => s !== 'engine' && (late || !LATE_SLOTS.includes(s)));
  for (const s of [...free].sort((a, b) => Number(b === 'internals') - Number(a === 'internals'))) { const id = start.parts?.[s]; // el interior del motor, antes que el turbo que lo necesita
    if (id && (late || !COMPONENTS[id].late) && !(s === 'tyres' && special(id, start)) && optionsFor(c, { parts }, s).includes(id)) parts[s] = id; }
  const floor = buildRating(c); let gap = Math.abs(buildRating(c, { parts }) - target);
  for (let step = 0; step < 24 && gap > 1; step++) {
    let pick: [Slot, string] | null = null, found = gap;
    free.forEach((_, i) => {
      const s = free[(i * 3 + order) % free.length];
      for (const id of optionsFor(c, { parts }, s)) {
        if (id === (parts[s] ?? stock[s]) || (!late && COMPONENTS[id].late) || (s === 'tyres' && special(id, start))) continue;
        const v = buildRating(c, { parts: { ...parts, [s]: id } }), d = Math.abs(v - target);
        if (v >= floor && d < found - 0.5) { found = d; pick = [s, id]; }
      }
    });
    if (!pick) break;
    parts[pick[0]] = pick[1]; gap = found;
  }
  for (const s of free) if (parts[s] === stock[s]) delete parts[s];
  if (gap > 2 && Object.keys(start.parts ?? {}).length) { // atascado partiendo de esas piezas: prueba desde la serie
    const fresh = match(c, target, order, {}, late); if (Math.abs(buildRating(c, fresh) - target) < gap) return fresh;
  }
  return Object.keys(parts).length ? { parts } : {};
}
