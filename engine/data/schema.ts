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
  engine: { baseHorsepower: number; baseTorqueNm: number; displacementL: number; peakTorqueRpm?: number; peakPowerRpm?: number; idleRpm?: number; limiterRpm?: number; /** Cuánto cunden las mejoras: 1 lo normal, más si el motor tiene mucho por sacar. */ tuningExponent?: number;
    /** Régimen al que un piloto patina el embrague en una salida a fondo. Sin él, el automático suelta cerca del ralentí. */ launchRpm?: number };
  /** O bien `ratios` y `final`, o bien `kmhPer1000`: los desarrollos de la ficha técnica (km/h a 1000 rpm). */
  gearbox: { ratios?: number[]; final?: number; kmhPer1000?: number[]; reverse: number };
  drive: 'FWD' | 'RWD' | 'AWD'; frontSplit?: number;
  aids: { abs: boolean; tractionControl: boolean; stabilityControl: boolean }; // equipamiento de serie de la versión
  brakes: { frontBias: number; handbrake: number };
  steering: { lockDeg: number; ackermann: number };
  aero: { cd: number; frontalArea: number; clFront: number; clRear: number; dragHeight: number };
}
export interface SurfaceTable { materials: { id: string; name: string; grip: number; slipScale: number; rolling: number; drag: number; heat: number }[] }
/** Lo que cambia cada firme al empaparse: factores, y resistencia que se suma. */
export type SoakTable = Record<string, { grip: number; slipScale: number; rolling: number; drag: number }>;
export interface WeatherSpec {
  name: string; note: string;
  rain: [number, number][]; // segundos de carrera, intensidad 0..1
  wet: number; air: number; // suelo mojado al empezar 0..1, °C
  wind: number; heading: number; gust: number; // m/s, rad hacia donde sopla, rachas 0..1
  fog: number; cloud: number; // solo aspecto, 0..1
  snow?: number; // nieve en el suelo y cayendo, 0..1
  live?: boolean; // el suelo cambia de verdad en carrera: se moja, se seca, se cubre y se limpia, y la trazada antes que lo demás
  fall?: [number, number][]; // segundos de carrera y nieve que cae, 0..1
  cover?: number; // nieve en la calzada al empezar, 0..1
}
/** `monte`: bajo una colina; `galeria`: abierto por un lado, contra los aludes; `madera`: puente cubierto de tablas. */
export type TunnelKind = 'monte' | 'galeria' | 'madera';
/** `piedra`: arcos de piedra; `hormigon`: viaducto; `acero`: celosía; `rojo`: barandas de madera lacada. */
export type BridgeKind = 'piedra' | 'hormigon' | 'acero' | 'rojo';
export interface TrackData {
  id: string; name: string; description: string;
  halfWidth: number; // m
  corners: [number, number, number][]; // vértices x, z y radio (m)
  elevation: [number, number][]; // fracción de vuelta, altura (m)
  start: [number, number]; // punto de la recta donde empieza la vuelta
  // lo de abajo es opcional: solo lo llevan los tramos de rally
  rally?: boolean; // sin pianos ni escapatorias de grava
  dirt?: [number, number][]; // tramos de tierra: de y hasta, en fracción de vuelta
  crests?: [number, number, number][]; // cambios de rasante: fracción de vuelta, altura (m) y largo (m)
  path?: [number, number][]; // eje por puntos, para calcar un trazado real; si está, sustituye a los vértices
  laps?: number; // vueltas de una carrera
  pit?: 1 | -1; // lado de los boxes: 1 derecha, -1 izquierda
  road?: boolean; // carretera abierta de asfalto: sin boxes, gradas ni pianos
  street?: boolean; // calle de ciudad: asfalto de muro a muro
  widths?: [number, number, number, number][]; // anchos propios por tramo: [parte de la vuelta, media calzada, m a la barrera izq., a la dcha.]; manda sobre `verge`
  paved?: [number, number][]; // tramos peatonales, de losa y sin pintura: de qué parte a qué parte de la vuelta
  tunnels?: [number, number, TunnelKind][]; // túneles: de qué parte a qué parte de la vuelta, y de qué clase
  bridges?: [number, number, BridgeKind][]; // puentes por los que pasa la pista, igual
  base?: string; // si es una variante, el circuito del que sale
  verge?: [number, number]; // m del eje a la barrera en recta, y lo que se ensancha por fuera de las curvas
}
export interface SimulationData {
  tickRate: number; substeps: number; maxTicksPerFrame: number;
  assists: { autoClutch: boolean; autoBlip: boolean; steeringAssist: number }; // comodidad para jugar con mando; las ayudas del coche van en su JSON
}
