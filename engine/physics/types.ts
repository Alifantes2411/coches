/**
 * Contratos del núcleo físico. TODO en unidades SI: m, kg, s, N, N·m, rad, rad/s, °C.
 * Ejes del cuerpo: X delante, Y arriba, Z derecha. Esquinas: 0 DI, 1 DD, 2 TI, 3 TD.
 */
import type { Curve } from './math/curve.ts';
import type { Vec3 } from './math/vec3.ts';

export const CORNERS = 4;
export type Drive = 'FWD' | 'RWD' | 'AWD';
export type DiffType = 'open' | 'lsd' | 'locked';

/** Entrada del conductor (humano o IA) para un tick. Adimensional salvo `steerAngle`. */
export interface DriverInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 izquierda .. 1 derecha (lo procesa la ayuda de dirección)
  steerAngle: number | null; // rad en la rueda; si no es null, salta la ayuda de dirección
  handbrake: number; // 0..1
  clutch: number; // 0 suelto .. 1 pisado
  gear: number | null; // marcha pedida (-1, 0, 1..n); null = cambio automático
}

/** Propiedades de un tipo de firme. Son multiplicadores sobre el neumático en asfalto seco. */
export interface SurfaceMaterial {
  id: string;
  grip: number; // × μ
  slipScale: number; // × deslizamiento de máximo agarre (los firmes sueltos piden más)
  rolling: number; // × resistencia a la rodadura
  drag: number; // N·s/m por N de carga: frenado viscoso al hundirse
  heat: number; // × calor que entra en la goma
  wet: number; // 0 seco .. 1 empapado: manda en lo que pierde cada goma y en lo que se enfría
  air: number; // °C del aire
  snow: number; // 0 limpio .. 1 cubierto de nieve: cualquier firme se porta como uno suelto
}

/** Resultado de consultar el suelo bajo un punto. Lo rellena quien implemente `GroundQuery`. */
export interface GroundSample {
  height: number; // m, incluye el relieve fino
  normal: Vec3; // unitario
  surface: number; // índice en la tabla de materiales
  water: number; // mm de agua encharcada
  oil: number; // 0 limpio .. 1 aceite recién derramado
  hint: number; // índice opaco para acelerar la siguiente consulta
}
export interface GroundQuery {
  readonly materials: ReadonlyArray<SurfaceMaterial>;
  sample(x: number, z: number, hint: number, out: GroundSample): void;
}

export interface TyreParams {
  muX: number; muY: number; // coeficiente máximo a la carga nominal
  loadSensitivity: number; // caída de μ por cada múltiplo de carga nominal
  nominalLoad: number; // N
  peakSlipRatio: number; // deslizamiento longitudinal de máximo agarre
  peakSlipAngle: number; // rad
  peakLoadShift: number; // cuánto crece el pico con la carga
  shapeX: number; curvatureX: number; // C y E de la Magic Formula (longitudinal)
  shapeY: number; curvatureY: number; // C y E (lateral)
  relaxationX: number; relaxationY: number; // m
  verticalStiffness: number; verticalDamping: number; // N/m, N·s/m
  rollingResistance: number; // N/N
  pneumaticTrail: number; // m, para el par autoalineante
  camberThrust: number; // fuerza lateral por rad de caída, en unidades de carga
  heatGain: number; // × calor que genera al deslizar
  surfaceGrip: Partial<Record<string, number>>; // × agarre en cada firme, por id; sin entrada, 1
  wetGrip: number; tread: number; // × agarre con el suelo empapado; 0 lisa .. 1 desaloja toda el agua
  thermal: { optimal: number; range: number; coldGrip: number; heatCapacity: number; coreCapacity: number; cooling: number; conduction: number; start: number };
  wear: { rate: number; gripLoss: number }; // fracción por J, pérdida de μ con la goma gastada
}

export interface AxleParams {
  springRate: number; // N/m en la rueda
  bump: number; rebound: number; // N·s/m
  antiRollBar: number; // N/m de diferencia de recorrido
  bumpTravel: number; droopTravel: number; // m desde la posición estática
  bumpStopRate: number; // N/m, progresivo
  rollCentre: number; // m sobre el suelo
  anti: number; // tangente del ángulo anti-hundimiento/anti-elevación
  camber: number; camberGain: number; // rad, rad/m
  track: number; // m
  wheelRadius: number; wheelInertia: number; unsprungMass: number; // m, kg·m², kg por rueda
  tyre: TyreParams;
}

export interface DiffParams { type: DiffType; preload: number; powerLock: number; coastLock: number } // N·m, fracción, fracción

export interface VehicleParams {
  id: string;
  mass: number; // kg en orden de marcha con conductor
  inertia: Vec3; // kg·m² (balanceo X, guiñada Y, cabeceo Z)
  wheelbase: number; cgToFront: number; cgHeight: number; // m
  rideDrop: number; // m que baja la carrocería respecto a la de serie; la física ya lo lleva en cgHeight, el render lo necesita aparte
  halfLength: number; halfWidth: number; // m, carrocería
  front: AxleParams; rear: AxleParams;
  engine: { idle: number; launch: number; redline: number; limiter: number; inertia: number; torque: Curve; friction: Curve; // rad/s, kg·m², N·m
    electric: Curve | null; // N·m del total que pone un motor eléctrico, sin retardo
    response: number; laggedShare: number; // s que tarda en llenar, y parte del par que depende de ese llenado
    consumption: number; recovery: number }; // L (o kWh) por kWh mecánico; parte de la retención que vuelve a la batería
  clutchCapacity: number; // N·m
  gearbox: { ratios: number[]; reverse: number; final: number; efficiency: number; shiftTime: number; direct: boolean }; // direct: sin embrague que resbale (eléctricos)
  drive: Drive; frontSplit: number; // reparto delantero del par (solo AWD)
  frontDiff: DiffParams; rearDiff: DiffParams; centreDiff: DiffParams;
  brakes: { torque: number; frontBias: number; handbrake: number; // N·m totales
    fade: { start: number[]; full: number[]; loss: number[]; heat: number[]; cooling: number[] } }; // por eje: °C, °C, pérdida máxima, J/K, × ventilación
  steering: { lock: number; ackermann: number }; // rad, 0..1
  aero: { cdA: number; clAFront: number; clARear: number; dragHeight: number }; // m²; Cl·A positivo = carga hacia abajo
}

/** Conducción arcade (assists/arcade.ts). Se lee en cada tick: se puede ajustar en marcha. */
/** Cómo encaja los golpes cada conducción. `lift`: cuánto lo levantan. `spin`: cuánto lo hacen girar, de un roce a un golpe fuerte. `dig`: cuánto se clava de lado en grava y hierba. */
export interface CrashParams { lift: number; spin: readonly [number, number]; dig: number }
export interface ArcadeParams {
  grip: number; power: number; brake: number; // × agarre, par del motor y frenos
  damage: number; // × daño de los golpes
  steer: number; // × rapidez del volante
  angle: number; // rad, derrape a fondo
  ease: number; // 0..2, lo fácil que es entrar en derrape frenando
  recover: number; // × lo deprisa que se endereza
}

/** Ayudas a la conducción. A cero (o `false`) queda el coche desnudo. */
export interface AssistParams {
  /** Deslizamiento que deja el freno antes de soltar, en veces el del ABS. Sin ABS de serie se frena a pulso: más basto. */
  pulse?: number;
  abs: boolean; tractionControl: boolean; autoClutch: boolean; autoBlip: boolean;
  stability: number; // 0..1 momento corrector de guiñada
  steeringAssist: number; // 0..1 límite por velocidad y contravolante para mando
  /** Lo que se ayuda a quien lleva mando y no tiene ESP, 0..1. Sin decir nada, lo normal. */
  hands?: number;
  /** Cuánto contravolantea solo el volante del mando, 0..1. Sin decir nada, todo. */
  catch?: number;
  /** Cuánto se nota que el peso se vaya hacia delante al soltar el gas o frenar de golpe, 1 lo normal. */
  weight?: number;
}
