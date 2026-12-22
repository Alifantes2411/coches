/** Forma de los JSON de datos, en unidades cómodas para editar (rpm, grados). El cargador los pasa a SI. */
export interface TyreData {
  id: string; name: string;
  muX: number; muY: number; loadSensitivity: number; nominalLoad: number;
  peakSlipRatio: number; peakSlipAngleDeg: number; peakLoadShift: number;
  shapeX: number; curvatureX: number; shapeY: number; curvatureY: number;
  relaxationX: number; relaxationY: number; verticalStiffness: number; verticalDamping: number;
  rollingResistance: number; pneumaticTrail: number; camberThrust: number;
  thermal: { optimal: number; range: number; coldGrip: number; heatCapacity: number; coreCapacity: number; cooling: number; conduction: number; start: number };
  wear: { rate: number; gripLoss: number };
}
export interface AxleData {
  rideFrequency: number; // Hz de la masa suspendida; fija el muelle
  bumpRatio: number; reboundRatio: number; // fracción del amortiguamiento crítico
  antiRollBar: number; // N/m
  bumpTravel: number; droopTravel: number; // m
  rollCentre: number; anti: number; camberDeg: number; camberGainDegPerM: number;
  track: number; wheelRadius: number; wheelInertia: number; unsprungMass: number;
  tyre: string; tyreSize: string;
}
export interface DiffData { type: 'open' | 'lsd' | 'locked'; preload: number; powerLock: number; coastLock: number }
export interface CarData {
  id: string; name: string; version: string; year: number;
  sources: string[]; notes?: string;
  real?: { zeroToHundred: number; topSpeed: number }; // s, km/h homologados, para validar
  mass: number; frontWeight: number; cgHeight: number; wheelbase: number;
  dimensions: { length: number; width: number; height: number };
  front: AxleData; rear: AxleData;
  engine: { idleRpm: number; redlineRpm: number; limiterRpm: number; inertia: number; torque: [number, number][]; friction: [number, number][] };
  clutchCapacity: number;
  /** O bien `ratios` y `final`, o bien `kmhPer1000`: los desarrollos de la ficha técnica (km/h a 1000 rpm). */
  gearbox: { ratios?: number[]; final?: number; kmhPer1000?: number[]; reverse: number; efficiency: number; shiftTime: number };
  drive: 'FWD' | 'RWD' | 'AWD'; frontSplit?: number;
  frontDiff?: DiffData; rearDiff?: DiffData; centreDiff?: DiffData;
  aids: { abs: boolean; tractionControl: boolean; stabilityControl: boolean }; // equipamiento de serie de la versión
  brakes: { decelG: number; frontBias: number; handbrake: number }; // decelG: frenada que pide el pedal a fondo
  steering: { lockDeg: number; ackermann: number };
  aero: { cd: number; frontalArea: number; clFront: number; clRear: number; dragHeight: number };
}
export interface SurfaceTable { materials: { id: string; name: string; grip: number; slipScale: number; rolling: number; drag: number; heat: number }[] }
export interface TrackData {
  id: string; name: string; description: string;
  halfWidth: number; // m
  corners: [number, number, number][]; // vértices x, z y radio (m)
  elevation: [number, number][]; // fracción de vuelta, altura (m)
  start: [number, number]; // punto de la recta donde empieza la vuelta
}
export interface SimulationData {
  tickRate: number; substeps: number; maxTicksPerFrame: number;
  assists: { autoClutch: boolean; autoBlip: boolean; steeringAssist: number }; // comodidad para jugar con mando; las ayudas del coche van en su JSON
}
