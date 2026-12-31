/** Catálogo de piezas y reglas de montaje. Los datos están en JSON; aquí solo se tipan, se buscan y se comprueban. */
import type { DiffParams } from '../physics/types.ts';
import assembly from './components/assembly.json' with { type: 'json' };
import catalogue from './components/components.json' with { type: 'json' };
import type { CarData } from './schema.ts';

export const SLOTS = ['engine', 'airFilter', 'exhaust', 'ecu', 'turbo', 'weight', 'gearbox', 'differential', 'suspension', 'tyres', 'brakes', 'internals', 'camshaft', 'cooling', 'clutch'] as const;
export type Slot = typeof SLOTS[number];
export type Tier = 'Stock' | 'Stage 1' | 'Stage 2' | 'Sport' | 'Semi-Pro' | 'Pro';
export type Aspiration = 'NA' | 'turbo' | 'hybrid' | 'electric';
export type Points = [number, number][];
type Gain = Partial<Record<Aspiration, number>>;

export interface Adjustment { min: number; max: number; step: number; default: number }
interface Part { name: string; tier: Tier; slot: Slot; late?: boolean; /* los rivales que igualan tus PR solo la montan si con las demás no llegan */ massKg?: number; massPosition?: number; adjustable?: Partial<Record<Setting, Adjustment>> }
export type Setting = 'rideHeightMm' | 'frontBias' | 'preloadNm';

export interface EnginePart extends Part {
  aspiration: Aspiration; redlineRPM: number; idleRPM: number; torqueCurvePoints: Points;
  throttleResponseTime: number; laggedTorqueShare: number; engineBrakingFactor: number;
  fuelOrBatteryConsumptionRate: number; consumptionUnit: string; rotatingInertia: { base: number; perLitre: number };
  electricAssist?: { torqueShare: number; fullToRpm: number; zeroAtRpm: number }; regenerationShare?: number;
}
export interface PowerPart extends Part { powerGain?: Gain; torqueGain?: Gain; responseFactor?: number; peakShiftRpm?: number; redlineShiftRpm?: number }
export interface TurboPart extends Part { powerFactor?: number; torqueFactor?: number; torqueCurvePoints?: Points; throttleResponseTime?: number; laggedTorqueShare?: number }
export interface InternalsPart extends PowerPart { strengthFactor?: number } // × CV que aguanta el motor
export interface ClutchPart extends Part { shiftFactor?: number; inertiaFactor?: number } // × tiempo de cambio y × inercia del motor
export interface WeightPart extends Part { massFactor?: number; cgShift?: number }
export interface GearboxPart extends Part {
  gears: number; shiftTime: number; efficiency: number; factoryRatios?: boolean; direct?: boolean;
  firstGearFactor?: number; topGearFactor?: number; progression?: number; fixedTotalRatio?: number;
}
export interface DiffPart extends Part { driven: DiffParams; centre: DiffParams; frontSplit?: number }
export interface SuspensionPart extends Part { rideHeightMm: number; stiffnessFactor: number; bumpRatio: number; reboundRatio: number; antiRollFactor: number; travelFactor: number; camberShiftDeg: number }
export interface TyrePart extends Part {
  gripLat: number; gripLong: number; slipAnglePeakDeg: number; slipRatioPeak: number; shapeY: number;
  optimalTempC: number; tempRangeC: number; startTempC: number; /* a la que sale a pista: las de competición, con calentadores */ coldGrip: number; wearRate: number; wearGripLoss: number; rollingResistance: number;
  heatGain: number; // × calor que genera la mezcla al deslizar: las blandas entran antes en temperatura
  surfaceGrip: Partial<Record<string, number>>; // × agarre en cada firme que no es asfalto (id de surfaces.json)
  wetGrip: number; tread: number; // × agarre con el suelo empapado; 0 lisa .. 1 dibujo que desaloja toda el agua
}
export interface BrakePart extends Part { forceFactor: number; rearForceFactor: number; fadeStartC: number[]; fadeFullC: number[]; fadeFactor: number[]; heatCapacityFront: number; heatCapacityRear: number; coolingFactor: number[] }

/** Una pieza por hueco. */
export interface PartSet {
  engine: EnginePart; airFilter: PowerPart; exhaust: PowerPart; ecu: PowerPart; turbo: TurboPart; weight: WeightPart;
  gearbox: GearboxPart; differential: DiffPart; suspension: SuspensionPart; tyres: TyrePart; brakes: BrakePart;
  internals: InternalsPart; camshaft: PowerPart; cooling: PowerPart; clutch: ClutchPart;
}
export type PartIds = Record<Slot, string>;
/** Lo que ha elegido el jugador: solo lo que cambia respecto a la serie, y los reglajes de las piezas ajustables. */
/** Lo que añaden a la física las piezas de carrocería y las llantas: coeficientes sobre el área frontal, peso y dónde cae (0 delante, 1 detrás), e inercia y peso de cada rueda. */
export interface BodyKit { cd: number; clFront: number; clRear: number; kg: number; position: number; wheelKg: number }
export interface Build { parts?: Partial<PartIds>; settings?: Partial<Record<Setting, number>>; kit?: BodyKit }

const db = catalogue.components_db;
export const COMPONENTS = {
  ...db.engine_archetypes, ...db.power_upgrades, ...db.drivetrain_components.gearboxes, ...db.drivetrain_components.differentials,
  ...db.suspension_kits, ...db.tire_compounds, ...db.brake_kits,
} as unknown as Record<string, Part>;

type Allowed = Partial<Record<'aspiration' | 'drive' | 'parts', string[]>>;
interface Rule { id: string; parts: string[]; requires?: Allowed; requiresAny?: Allowed; forbids?: Allowed; reason: string }
export const RULES = assembly.assembly_formulas.compatibility_rules as Rule[];

const NEUTRAL: Partial<PartIds> = { airFilter: 'AirFilter_Stock', exhaust: 'Exhaust_Stock', ecu: 'ECU_Stock', turbo: 'Turbo_None', weight: 'Weight_Stock', internals: 'Internals_Stock', camshaft: 'Camshaft_Stock', cooling: 'Cooling_Stock', clutch: 'Clutch_Stock' };

/** Piezas montadas: las de serie del coche con los cambios de `build` encima. */
export function partIds(c: CarData, build: Build = {}): PartIds { return { ...NEUTRAL, ...c.stock, ...build.parts } as PartIds; }

export function partSet(ids: PartIds): PartSet {
  const out: Record<string, Part> = {};
  for (const s of SLOTS) {
    const part = COMPONENTS[ids[s]];
    if (!part || part.slot !== s) throw new Error(`Pieza no válida para "${s}": ${ids[s]}`);
    out[s] = part;
  }
  return out as unknown as PartSet;
}

/** Reglas que incumple una combinación. Vacío = se puede montar. */
export function conflicts(c: CarData, ids: PartIds): string[] {
  const fitted = Object.values(ids), facts = { aspiration: [partSet(ids).engine.aspiration as string], drive: [c.drive as string], parts: fitted };
  const has = (want: Allowed): boolean => (Object.keys(want) as (keyof Allowed)[]).some(k => want[k]!.some(v => facts[k].includes(v)));
  const all = (want: Allowed): boolean => (Object.keys(want) as (keyof Allowed)[]).every(k => want[k]!.some(v => facts[k].includes(v)));
  return RULES.filter(r => r.parts.some(p => fitted.includes(p)) && ((r.requires && !all(r.requires)) || (r.requiresAny && !has(r.requiresAny)) || (r.forbids && has(r.forbids)))).map(r => r.reason);
}

/** Piezas que se pueden poner en un hueco con el resto del montaje tal como está. */
export function optionsFor(c: CarData, build: Build, slot: Slot): string[] {
  const ids = partIds(c, build);
  return Object.keys(COMPONENTS).filter(id => COMPONENTS[id].slot === slot && !conflicts(c, { ...ids, [slot]: id }).length);
}

/** Reglajes disponibles con las piezas montadas y su valor actual, dentro de los límites de la pieza. */
export function adjustments(set: PartSet, build: Build = {}): Partial<Record<Setting, Adjustment & { value: number }>> {
  const out: Partial<Record<Setting, Adjustment & { value: number }>> = {};
  for (const s of SLOTS) for (const [k, a] of Object.entries(set[s].adjustable ?? {}) as [Setting, Adjustment][])
    out[k] = { ...a, value: Math.min(a.max, Math.max(a.min, build.settings?.[k] ?? a.default)) };
  return out;
}
