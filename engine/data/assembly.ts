/**
 * Ensamblador: chasis + piezas → parámetros SI del núcleo. Es el único sitio donde se combinan piezas y se cambian unidades.
 * Las ecuaciones están descritas en `components/assembly.json`; una prueba comprueba que ambas dan lo mismo.
 */
import { Curve } from '../physics/math/curve.ts';
import { DEG, GRAVITY, RPM_TO_RAD, clamp, lerp } from '../physics/math/scalar.ts';
import type { AxleParams, DiffParams, TyreParams, VehicleParams } from '../physics/types.ts';
import { type BodyKit, type Build, type PartSet, type Points, type TyrePart, SLOTS, adjustments, conflicts, partIds, partSet } from './components.ts';
import assembly from './components/assembly.json' with { type: 'json' };
import type { AxleData, CarData, TyreModelData } from './schema.ts';
import model from './tyres/model.json' with { type: 'json' };
import { validateCar, validateTyre } from './validate.ts';

export const K = assembly.assembly_formulas.constants;
const OPEN: DiffParams = { type: 'open', preload: 0, powerLock: 0, coastLock: 0 };

export interface EngineSpec {
  hp: number; nm: number; idleRpm: number; peakTorqueRpm: number; peakPowerRpm: number; redlineRpm: number; limiterRpm: number;
  torque: Points; electric: Points | null; friction: Points; // [rpm, N·m]
}

/** Régimen de par máximo (el último de la meseta) y de potencia máxima de una curva normalizada. */
function peaks(shape: Curve): [number, number] {
  let xT = 0, best = 0, xP = 1;
  for (let i = 0; i <= 200; i++) { const x = i / 200, y = shape.at(x); if (y >= 0.9995) xT = x; best = Math.max(best, x * y); }
  for (let i = 200; i >= Math.round(xT * 200); i--) if (i / 200 * shape.at(i / 200) >= best * 0.997) xP = i / 200;
  return [xT, xP];
}

/** Curva de par final: la forma del arquetipo, estirada para pasar por la potencia, el par y los regímenes del coche ya mejorado. */
export function engineSpec(c: CarData, set: PartSet): EngineSpec {
  const a = set.engine, e = c.engine, kit = set.turbo.torqueCurvePoints, kind = kit ? 'turbo' : a.aspiration;
  const upgrades = [set.airFilter, set.exhaust, set.ecu, set.internals, set.camshaft, set.cooling], electric = a.aspiration === 'electric';
  const gain = (k: 'powerGain' | 'torqueGain'): number => upgrades.reduce((m, u) => m * (1 + (u[k]?.[kind] ?? 0)), 1), room = e.tuningExponent ?? 1; // lo que cunden las mejoras en este motor
  const hp = e.baseHorsepower * (gain('powerGain') * (set.turbo.powerFactor ?? 1)) ** room;
  const shape = new Curve(kit ?? a.torqueCurvePoints), [xT, xP] = peaks(shape);
  const baseLimiter = e.limiterRpm ?? a.redlineRPM, shift = (set.exhaust.peakShiftRpm ?? 0) + (set.camshaft.peakShiftRpm ?? 0), extra = (set.ecu.redlineShiftRpm ?? 0) + (set.internals.redlineShiftRpm ?? 0), limiterRpm = baseLimiter + extra;
  const own = kit ? undefined : e; // un kit de turbo impone su propia forma
  const peakPowerRpm = Math.min(limiterRpm * 0.97, (own?.peakPowerRpm ?? (electric ? K.hpPerNmRpm * e.baseHorsepower / e.baseTorqueNm : xP * baseLimiter)) + shift + extra * 0.6);
  const peakTorqueRpm = electric ? peakPowerRpm : Math.min(peakPowerRpm * 0.97, (own?.peakTorqueRpm ?? xT * baseLimiter) + shift);
  const atPower = K.hpPerNmRpm * hp / peakPowerRpm; // N·m en el régimen de potencia máxima
  const nm = Math.max(e.baseTorqueNm * (gain('torqueGain') * (set.turbo.torqueFactor ?? 1)) ** room, atPower), yP = shape.at(xP);
  const at = (rpm: number): number => {
    if (rpm <= peakTorqueRpm) return Math.min(nm * shape.at(rpm / peakTorqueRpm * xT), K.hpPerNmRpm * hp / Math.max(1, rpm)); // la meseta acaba donde se llega a la potencia
    if (rpm <= peakPowerRpm) {
      const t = (rpm - peakTorqueRpm) / (peakPowerRpm - peakTorqueRpm), x = lerp(xT, xP, t);
      return Math.min(nm * shape.at(x) * lerp(1, atPower / (nm * yP), t), K.hpPerNmRpm * hp / rpm);
    }
    const x = lerp(xP, 1, (rpm - peakPowerRpm) / (limiterRpm - peakPowerRpm)); // pasado el pico manda la potencia que se conserva
    return K.hpPerNmRpm * hp / rpm * Math.min(1, x * shape.at(x) / (xP * yP));
  };
  const rpms = new Set([peakTorqueRpm, peakPowerRpm, limiterRpm]);
  const n = electric ? 60 : 28; // la curva de un eléctrico tiene un codo muy marcado
  for (let i = 0; i < n; i++) { const r = limiterRpm * i / n; if (![...rpms].some(q => Math.abs(q - r) < limiterRpm / n / 3)) rpms.add(r); }
  const grid = [...rpms].sort((p, q) => p - q), burn = grid.map(r => at(r)), help = a.electricAssist;
  const assist = help ? grid.map((r, i) => clamp(help.torqueShare * nm * clamp((help.zeroAtRpm - r) / (help.zeroAtRpm - help.fullToRpm), 0, 1), 0, nm - burn[i])) : null;
  const brake = (rpm: number): number => {
    const x = rpm / baseLimiter, regen = (a.regenerationShare ?? 0) * Math.min(1, x / 0.04, electric ? peakPowerRpm / Math.max(1, rpm) : 1);
    return e.baseTorqueNm * (a.engineBrakingFactor * (0.24 + 0.5 * x + 0.26 * x * x) + regen);
  };
  return {
    hp, nm, idleRpm: e.idleRpm ?? a.idleRPM, peakTorqueRpm, peakPowerRpm, redlineRpm: limiterRpm - K.redZoneRpm, limiterRpm,
    torque: grid.map((r, i) => [r, burn[i] + (assist?.[i] ?? 0)]), electric: assist ? grid.map((r, i) => [r, assist[i]]) : electric ? grid.map((r, i) => [r, burn[i]]) : null,
    friction: [0, 0.04, 0.12, 0.3, 0.5, 0.75, 1, 1.1].map(x => [x * baseLimiter, brake(x * baseLimiter)]),
  };
}

/** Relaciones totales (motor/rueda) de cada marcha. */
export function gearRatios(c: CarData, set: PartSet): number[] {
  const g = c.gearbox, box = set.gearbox, driven = c.drive === 'RWD' ? c.rear : c.front;
  if (box.fixedTotalRatio) return [box.fixedTotalRatio];
  const own = g.kmhPer1000?.map(v => 1000 * RPM_TO_RAD * driven.wheelRadius * 3.6 / v) ?? g.ratios!.map(r => r * g.final!);
  if (box.factoryRatios && box.gears === own.length) return own;
  const first = own[0] * box.firstGearFactor!, top = own.at(-1)! * box.topGearFactor!, n = box.gears;
  return Array.from({ length: n }, (_, i) => first * (top / first) ** ((i / (n - 1)) ** box.progression!));
}

/** Compuesto + tamaño (carga nominal en N) → neumático del núcleo. */
export function toTyre(t: TyrePart, nominalLoad: number, base: TyreModelData = model): TyreParams {
  validateTyre({ ...base, ...t });
  return {
    muX: t.gripLong * K.gripToMu, muY: t.gripLat * K.gripToMu, nominalLoad, loadSensitivity: base.loadSensitivity,
    peakSlipRatio: t.slipRatioPeak, peakSlipAngle: t.slipAnglePeakDeg * DEG, peakLoadShift: base.peakLoadShift,
    shapeX: base.shapeX, curvatureX: base.curvatureX, shapeY: t.shapeY, curvatureY: base.curvatureY, relaxationX: base.relaxationX, relaxationY: base.relaxationY,
    verticalStiffness: base.verticalStiffnessPerN * nominalLoad, verticalDamping: base.verticalDamping,
    rollingResistance: t.rollingResistance, pneumaticTrail: base.pneumaticTrail, camberThrust: base.camberThrust,
    thermal: { ...base.thermal, optimal: t.optimalTempC, range: t.tempRangeC, coldGrip: t.coldGrip, start: t.startTempC },
    wear: { rate: base.wearRate * t.wearRate, gripLoss: t.wearGripLoss }, heatGain: t.heatGain, surfaceGrip: t.surfaceGrip, wetGrip: t.wetGrip, tread: t.tread,
  };
}

function toAxle(a: AxleData, sprung: number, set: PartSet, drop: number, tyre: TyreParams, wheelKg = 0): AxleParams {
  const s = set.suspension, w = 2 * Math.PI * a.rideFrequency, k = sprung * w * w * s.stiffnessFactor, critical = 2 * Math.sqrt(k * sprung);
  return {
    springRate: k, bump: critical * s.bumpRatio, rebound: critical * s.reboundRatio, antiRollBar: a.antiRollBar * s.antiRollFactor,
    bumpTravel: Math.max(0.03, a.bumpTravel * s.travelFactor - Math.max(0, drop) * 0.3), droopTravel: a.droopTravel * s.travelFactor, bumpStopRate: k * 4,
    rollCentre: a.rollCentre, anti: a.anti, camber: (a.camberDeg + s.camberShiftDeg) * DEG, camberGain: a.camberGainDegPerM * DEG,
    track: a.track, wheelRadius: a.wheelRadius, wheelInertia: a.wheelInertia + wheelKg * (a.wheelRadius * 0.62) ** 2, unsprungMass: a.unsprungMass + wheelKg, tyre,
  };
}

/** Masa total y parte que cae delante, sumando lo que pesa (o ahorra) cada pieza respecto a la de serie. */
export function massOf(c: CarData, set: PartSet, stock: PartSet, kit?: BodyKit): { mass: number; frontWeight: number } {
  let mass = c.mass, front = c.mass * c.frontWeight;
  const add = (kg: number, position: number): void => { mass += kg; front += kg * (1 - position); };
  for (const s of SLOTS) { add(set[s].massKg ?? 0, set[s].massPosition ?? 0.5); add(-(stock[s].massKg ?? 0), stock[s].massPosition ?? 0.5); }
  add(c.mass * (set.weight.massFactor ?? 0), set.weight.massPosition ?? 0.5);
  if (kit) { add(kit.kg, kit.position); add(kit.wheelKg * 4, 0.5); }
  return { mass, frontWeight: front / mass };
}

/** FinalCarPhysics: todo lo que lee el controlador del vehículo. Lanza un error si las piezas no son compatibles. */
export function assemble(c: CarData, build: Build = {}): VehicleParams {
  validateCar(c);
  const ids = partIds(c, build), bad = conflicts(c, ids);
  if (bad.length) throw new Error(`Montaje no válido en "${c.id}": ${bad.join(' ')}`);
  const set = partSet(ids), stock = partSet(partIds(c)), adjust = adjustments(set, build), L = c.wheelbase, d = c.dimensions;
  const { mass, frontWeight } = massOf(c, set, stock, build.kit), rideDrop = (stock.suspension.rideHeightMm - (adjust.rideHeightMm?.value ?? set.suspension.rideHeightMm)) / 1000;
  const sprung = mass - 2 * (c.front.unsprungMass + c.rear.unsprungMass), box = (a: number, b: number, k: number): number => k * mass * (a * a + b * b) / 12;
  const engine = engineSpec(c, set), a = set.engine, lag = set.turbo, si = (p: Points): Curve => new Curve(p.map(([r, t]) => [r * RPM_TO_RAD, t] as const));
  const response = (lag.throttleResponseTime ?? a.throttleResponseTime) * (set.airFilter.responseFactor ?? 1) * (set.ecu.responseFactor ?? 1);
  const tyre: TyreParams = { ...toTyre(set.tyres, c.mass * GRAVITY / 4 * K.tyreLoadMargin), id: partIds(c, build).tyres }; // el tamaño lo pone el peso de fábrica: aligerar da agarre
  const g = set.gearbox, diff = set.differential, driven = adjust.preloadNm ? { ...diff.driven, preload: adjust.preloadNm.value } : diff.driven;
  const b = set.brakes, bias = adjust.frontBias?.value ?? c.brakes.frontBias, front = b.forceFactor * bias, rear = b.forceFactor * (1 - bias) * b.rearForceFactor;
  return {
    id: c.id, mass, wheelbase: L, cgToFront: L * (1 - frontWeight), cgHeight: c.cgHeight - rideDrop + (set.weight.cgShift ?? 0), rideDrop,
    halfLength: d.length / 2, halfWidth: d.width / 2,
    // caja homogénea corregida con los factores habituales medidos en turismos
    inertia: { x: box(d.width, d.height, 1.05), y: box(d.length, d.width, 0.98), z: box(d.length, d.height, 1.0) },
    front: toAxle(c.front, sprung * frontWeight / 2, set, rideDrop, tyre, build.kit?.wheelKg), rear: toAxle(c.rear, sprung * (1 - frontWeight) / 2, set, rideDrop, tyre, build.kit?.wheelKg),
    engine: {
      idle: engine.idleRpm * RPM_TO_RAD, launch: (c.engine.launchRpm ?? engine.idleRpm) * RPM_TO_RAD, redline: engine.redlineRpm * RPM_TO_RAD, limiter: engine.limiterRpm * RPM_TO_RAD,
      inertia: (a.rotatingInertia.base + a.rotatingInertia.perLitre * c.engine.displacementL) * (set.clutch.inertiaFactor ?? 1), torque: si(engine.torque), friction: si(engine.friction), electric: engine.electric ? si(engine.electric) : null,
      response, laggedShare: lag.laggedTorqueShare ?? a.laggedTorqueShare, consumption: a.fuelOrBatteryConsumptionRate, recovery: a.regenerationShare ? K.regenerationEfficiency : 0,
    },
    clutchCapacity: engine.nm * K.clutchMargin,
    gearbox: { ratios: gearRatios(c, set), final: 1, reverse: g.fixedTotalRatio ?? c.gearbox.reverse * (c.gearbox.kmhPer1000 ? 1 : c.gearbox.final!), efficiency: g.efficiency, shiftTime: g.shiftTime * (set.clutch.shiftFactor ?? 1), direct: !!g.direct },
    drive: c.drive, frontSplit: diff.frontSplit ?? c.frontSplit ?? 0.5,
    frontDiff: c.drive === 'RWD' ? OPEN : driven, rearDiff: c.drive === 'FWD' ? OPEN : driven, centreDiff: diff.centre,
    brakes: {
      torque: K.referenceDecelG * (front + rear) * GRAVITY * c.mass * (c.front.wheelRadius + c.rear.wheelRadius) / 2, frontBias: front / (front + rear), handbrake: c.brakes.handbrake,
      fade: { start: b.fadeStartC, full: b.fadeFullC, loss: [K.fadeLoss * b.fadeFactor[0], K.fadeLoss * b.fadeFactor[1]], heat: [b.heatCapacityFront, b.heatCapacityRear], cooling: [b.coolingFactor[0], b.coolingFactor[1]] },
    },
    steering: { lock: c.steering.lockDeg * DEG, ackermann: c.steering.ackermann },
    aero: { cdA: (c.aero.cd + (build.kit?.cd ?? 0)) * c.aero.frontalArea, clAFront: (c.aero.clFront + (build.kit?.clFront ?? 0)) * c.aero.frontalArea, clARear: (c.aero.clRear + (build.kit?.clRear ?? 0)) * c.aero.frontalArea, dragHeight: c.aero.dragHeight },
  };
}
