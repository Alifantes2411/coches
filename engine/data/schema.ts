/** Forma de los JSON de datos, en unidades cómodas para editar (rpm, grados). El cargador los pasa a SI. */
/** Lo que comparten todos los neumáticos; el compuesto (catálogo de piezas) pone el resto. */
export interface TyreModelData {
  loadSensitivity: number; peakLoadShift: number; shapeX: number; curvatureX: number; curvatureY: number;
  relaxationX: number; relaxationY: number; verticalStiffnessPerN: number; verticalDamping: number;
  pneumaticTrail: number; camberThrust: number; wearRate: number; // fracción por J con wearRate 1
  thermal: { heatCapacity: number; coreCapacity: number; cooling: number; conduction: number; start: number };
}
export interface AxleData {
  rideFrequency: number; // Hz de la masa suspendida con la suspensión de confort; el kit lo endurece
  antiRollBar: number; // N/m
  bumpTravel: number; droopTravel: number; // m
  rollCentre: number; anti: number; camberDeg: number; camberGainDegPerM: number;
  track: number; wheelRadius: number; wheelInertia: number; unsprungMass: number;
  tyreSize: string;
}
/** Chasis base. No lleva ni curva de par, ni agarre, ni frenada: eso lo ponen las piezas de `stock` o las que se monten. */
export interface CarData {
  id: string; name: string; version: string; year: number;
  sources: string[]; notes?: string;
  real?: { zeroToHundred: number; topSpeed: number }; // s, km/h homologados, para validar
  mass: number; frontWeight: number; cgHeight: number; wheelbase: number;
  dimensions: { length: number; width: number; height: number };
  front: AxleData; rear: AxleData;
  stock: Record<'engine' | 'gearbox' | 'differential' | 'suspension' | 'tyres' | 'brakes', string>; // piezas de fábrica (components.json)
  /** Los regímenes son opcionales: sin ellos manda el arquetipo. */
  engine: { baseHorsepower: number; baseTorqueNm: number; displacementL: number; peakTorqueRpm?: number; peakPowerRpm?: number; idleRpm?: number; limiterRpm?: number };
  /** O bien `ratios` y `final`, o bien `kmhPer1000`: los desarrollos de la ficha técnica (km/h a 1000 rpm). */
  gearbox: { ratios?: number[]; final?: number; kmhPer1000?: number[]; reverse: number };
  drive: 'FWD' | 'RWD' | 'AWD'; frontSplit?: number;
  aids: { abs: boolean; tractionControl: boolean; stabilityControl: boolean }; // equipamiento de serie de la versión
  brakes: { frontBias: number; handbrake: number };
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
