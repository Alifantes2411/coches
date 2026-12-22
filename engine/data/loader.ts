/** Convierte los JSON en los parámetros SI del núcleo. Es el único sitio donde se cambian unidades. */
import { Curve } from '../physics/math/curve.ts';
import { DEG, GRAVITY, RPM_TO_RAD } from '../physics/math/scalar.ts';
import type { AxleParams, DiffParams, SurfaceMaterial, TyreParams, VehicleParams } from '../physics/types.ts';
import type { AxleData, CarData, SurfaceTable, TyreData } from './schema.ts';
import { validateCar, validateTyre } from './validate.ts';

const OPEN: DiffParams = { type: 'open', preload: 0, powerLock: 0, coastLock: 0 };

export function toTyre(t: TyreData): TyreParams {
  validateTyre(t);
  const { id: _id, name: _name, peakSlipAngleDeg, ...rest } = t;
  return { ...rest, peakSlipAngle: peakSlipAngleDeg * DEG };
}

function toAxle(a: AxleData, sprung: number, tyres: Record<string, TyreData>): AxleParams {
  const tyre = tyres[a.tyre];
  if (!tyre) throw new Error(`Neumático desconocido: ${a.tyre}`);
  const w = 2 * Math.PI * a.rideFrequency, k = sprung * w * w, critical = 2 * Math.sqrt(k * sprung);
  return {
    springRate: k, bump: critical * a.bumpRatio, rebound: critical * a.reboundRatio, antiRollBar: a.antiRollBar,
    bumpTravel: a.bumpTravel, droopTravel: a.droopTravel, bumpStopRate: k * 4,
    rollCentre: a.rollCentre, anti: a.anti, camber: a.camberDeg * DEG, camberGain: a.camberGainDegPerM * DEG,
    track: a.track, wheelRadius: a.wheelRadius, wheelInertia: a.wheelInertia, unsprungMass: a.unsprungMass, tyre: toTyre(tyre),
  };
}

export function toVehicle(c: CarData, tyres: Record<string, TyreData>): VehicleParams {
  validateCar(c);
  const L = c.wheelbase, toFront = L * (1 - c.frontWeight), d = c.dimensions;
  const sprung = c.mass - 2 * (c.front.unsprungMass + c.rear.unsprungMass);
  const box = (a: number, b: number, k: number): number => k * c.mass * (a * a + b * b) / 12;
  const driven = c.drive === 'RWD' ? c.rear : c.front, g = c.gearbox;
  // km/h a 1000 rpm → relación total: ω_motor / ω_rueda
  const total = g.kmhPer1000?.map(v => (1000 * RPM_TO_RAD * driven.wheelRadius * 3.6) / v);
  return {
    id: c.id, mass: c.mass, wheelbase: L, cgToFront: toFront, cgHeight: c.cgHeight, halfLength: d.length / 2, halfWidth: d.width / 2,
    // caja homogénea corregida con los factores habituales medidos en turismos
    inertia: { x: box(d.width, d.height, 1.05), y: box(d.length, d.width, 0.98), z: box(d.length, d.height, 1.0) },
    front: toAxle(c.front, sprung * c.frontWeight / 2, tyres), rear: toAxle(c.rear, sprung * (1 - c.frontWeight) / 2, tyres),
    engine: {
      idle: c.engine.idleRpm * RPM_TO_RAD, redline: c.engine.redlineRpm * RPM_TO_RAD, limiter: c.engine.limiterRpm * RPM_TO_RAD, inertia: c.engine.inertia,
      torque: new Curve(c.engine.torque.map(([r, t]) => [r * RPM_TO_RAD, t] as const)),
      friction: new Curve(c.engine.friction.map(([r, t]) => [r * RPM_TO_RAD, t] as const)),
    },
    clutchCapacity: c.clutchCapacity,
    gearbox: { ratios: total ?? g.ratios!, final: total ? 1 : g.final!, reverse: g.reverse, efficiency: g.efficiency, shiftTime: g.shiftTime },
    drive: c.drive, frontSplit: c.frontSplit ?? 0.5,
    frontDiff: c.frontDiff ?? OPEN, rearDiff: c.rearDiff ?? OPEN, centreDiff: c.centreDiff ?? OPEN,
    brakes: { torque: c.brakes.decelG * GRAVITY * c.mass * (c.front.wheelRadius + c.rear.wheelRadius) / 2, frontBias: c.brakes.frontBias, handbrake: c.brakes.handbrake },
    steering: { lock: c.steering.lockDeg * DEG, ackermann: c.steering.ackermann },
    aero: { cdA: c.aero.cd * c.aero.frontalArea, clAFront: c.aero.clFront * c.aero.frontalArea, clARear: c.aero.clRear * c.aero.frontalArea, dragHeight: c.aero.dragHeight },
  };
}

export const toMaterials = (s: SurfaceTable): SurfaceMaterial[] => s.materials.map(({ name: _name, ...m }) => m);
