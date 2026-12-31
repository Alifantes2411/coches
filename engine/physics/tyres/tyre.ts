/**
 * Neumático: Magic Formula con deslizamiento combinado por similitud, retardo por longitud de relajación,
 * temperatura (superficie y carcasa) y desgaste. No conoce el chasis: recibe velocidades y carga, devuelve fuerzas.
 */
import { clamp, smoothstep } from '../math/scalar.ts';
import type { SurfaceMaterial, TyreParams } from '../types.ts';
import { magic, solveStiffness } from './magicFormula.ts';

const MAX_NORMALISED_SLIP = 8; // más allá la curva ya es plana; evita que el retardo se "enrolle"
const LEAN: readonly [number, number] = [0.085, 0.13]; // rad: a partir de aquí la rueda apoya de canto, y cuánto más hasta perder la mitad del agarre
const CLIFF: readonly [number, number] = [0.6, 0.6]; // desgaste desde el que la goma cae de golpe, y cuánto agarre de más pierde entonces, en veces lo que perdía
const VENT: readonly [number, number] = [92, 40]; // °C desde los que la goma suelta calor mucho más deprisa, y cuántos más hacen falta para el doble: así no se dispara sola
const LOW_SPEED_DAMPING = 0.015; // s, amortigua el muelle de la carcasa con el coche parado

/** Lo que se defiende una goma en un firme. Con nieve encima cuenta cómo va en suelo suelto: los tacos muerden y la lisa patina. */
export function biteOn(on: TyreParams['surfaceGrip'], m: Pick<SurfaceMaterial, 'id' | 'snow'>): number { const own = on[m.id] ?? 1; return m.snow > 0 ? own + ((on.dirt ?? 1) - own) * m.snow : own; }

export class Tyre {
  // salidas del último cálculo (N, N·m)
  fx = 0; fy = 0; mz = 0;
  /** ∂Fx/∂ω, para la integración implícita de la rueda (N·s/rad). */
  stiffness = 0;
  // estado
  wheelSlip = 0; peakSlip = 0; // lo que mide el sensor de la rueda (sin relajación) y el deslizamiento óptimo con esta carga y firme
  slipRatio = 0; slipAngle = 0; // valores efectivos (tras la relajación)
  slip = 0; // deslizamiento combinado normalizado: 1 = máximo agarre
  mu = 0; slipPower = 0; // W disipados en la huella
  floating = 0; // 0..1: parte de la huella que flota sobre el agua (aquaplaning)
  patch = 1; // × agarre por mal apoyo de la huella (dirección o suspensión dobladas)
  side = 1; // × agarre de costado: baja en las de atrás cuando el peso se va de golpe hacia delante
  surfaceTemp: number; coreTemp: number; wear = 0; // °C, °C, 0..1
  worn = 0; // 0..1, desgaste con el que sale
  private deflX = 0; private deflY = 0; // m, deformación de la carcasa
  private bx: number; private by: number;

  constructor(public p: TyreParams) {
    this.bx = solveStiffness(p.shapeX, p.curvatureX);
    this.by = solveStiffness(p.shapeY, p.curvatureY);
    this.surfaceTemp = this.coreTemp = p.thermal.start;
  }

  /** Goma nueva o de otro tipo, en boxes: sale a la temperatura de los calentadores. */
  swap(p: TyreParams, worn = 0): void {
    this.p = p; this.bx = solveStiffness(p.shapeX, p.curvatureX); this.by = solveStiffness(p.shapeY, p.curvatureY);
    this.worn = worn; this.reset();
  }

  reset(): void {
    this.fx = this.fy = this.mz = this.slipRatio = this.slipAngle = this.slip = this.deflX = this.deflY = this.slipPower = this.floating = 0; this.wear = this.worn;
    this.surfaceTemp = this.coreTemp = this.p.thermal.start;
  }

  /** Agarre relativo por temperatura y desgaste (1 = óptimo). */
  condition(): number {
    const t = this.p.thermal, d = (0.6 * this.surfaceTemp + 0.4 * this.coreTemp - t.optimal) / t.range;
    return Math.max(t.coldGrip, 1 - (1 - t.coldGrip) * d * d) * this.tread();
  }
  /** Lo que queda de agarre por desgaste: baja poco a poco y, pasada la mitad larga de su vida, cae de golpe y patina. */
  tread(): number { return 1 - this.p.wear.gripLoss * (this.wear + CLIFF[1] * smoothstep(CLIFF[0], 1, this.wear)); }
  /** Pone la goma entera a una temperatura: en la parrilla salen frías, y más cuanto más fresco está el día. */
  warmTo(celsius: number): void { this.surfaceTemp = this.coreTemp = celsius; }

  /**
   * @param vLong velocidad del cubo en la dirección de la rueda (m/s)
   * @param vLat  velocidad del cubo hacia la derecha de la rueda (m/s)
   * @param spin  velocidad de giro (rad/s)   @param radius radio cargado (m)
   * @param load  carga vertical (N)          @param camber caída hacia la derecha (rad)
   * @param water agua encharcada bajo la rueda (mm)
   */
  update(dt: number, vLong: number, vLat: number, spin: number, radius: number, load: number, camber: number, surf: SurfaceMaterial, water = 0): void {
    const p = this.p;
    if (load <= 0) {
      this.fx = this.fy = this.mz = this.stiffness = this.slipPower = this.slip = 0;
      this.deflX *= 0.9; this.deflY *= 0.9;
      return;
    }
    const over = clamp(load / p.nominalLoad - 1, -0.9, 2.5);
    // de canto apoya media huella: un coche alto con goma muy pegajosa desliza en vez de volcar
    const edge = clamp((Math.abs(camber) - LEAN[0]) / LEAN[1], 0, 1);
    // charco: por encima de cierta velocidad el dibujo no da abasto y la goma flota
    this.floating = water > 0 ? Math.min(1, water / 1.8) * smoothstep(0.75, 1.45, Math.abs(vLong) / (15 + 13 * p.tread) * Math.sqrt(water / 2)) : 0;
    const wet = surf.wet > 0 || this.floating > 0 ? (1 - surf.wet * (1 - p.wetGrip)) * (1 - 0.72 * this.floating) : 1;
    const grip = wet * this.condition() * this.patch * surf.grip * biteOn(p.surfaceGrip, surf) * (1 - p.loadSensitivity * over) * (1 - 0.6 * edge);
    const peak = (1 + p.peakLoadShift * over) * surf.slipScale;
    const kp = p.peakSlipRatio * peak, ap = Math.tan(p.peakSlipAngle) * peak;

    // relajación: integración exacta de  u' = Vs − |Vx|·u/σ, válida también a velocidad cero
    const speed = Math.abs(vLong), slipV = spin * radius - vLong;
    this.wheelSlip = slipV / Math.max(speed, 1); this.peakSlip = kp;
    const ax = speed / p.relaxationX, ay = speed / p.relaxationY;
    const ex = Math.exp(-ax * dt), ey = Math.exp(-ay * dt);
    const px = ax > 1e-4 ? (1 - ex) / ax : dt, py = ay > 1e-4 ? (1 - ey) / ay : dt;
    const limX = MAX_NORMALISED_SLIP * kp * p.relaxationX, limY = MAX_NORMALISED_SLIP * ap * p.relaxationY;
    this.deflX = clamp(this.deflX * ex + slipV * px, -limX, limX);
    this.deflY = clamp(this.deflY * ey + vLat * py, -limY, limY);
    const damp = LOW_SPEED_DAMPING * clamp(1 - speed / 3, 0, 1);
    this.slipRatio = (this.deflX + damp * slipV) / p.relaxationX;
    const tan = (this.deflY + damp * vLat) / p.relaxationY;
    this.slipAngle = Math.atan(tan);

    // deslizamiento combinado
    const sx = this.slipRatio / kp, sy = tan / ap, s = Math.sqrt(sx * sx + sy * sy);
    this.slip = s;
    const k = s > 1e-6 ? 1 / s : 0;
    const dx = p.muX * grip * load, dy = p.muY * grip * load * this.side;
    const secantX = s > 1e-6 ? magic(s, this.bx, p.shapeX, p.curvatureX) * k : this.bx * p.shapeX;
    const secantY = s > 1e-6 ? magic(s, this.by, p.shapeY, p.curvatureY) * k : this.by * p.shapeY;
    this.fx = dx * secantX * sx;
    this.fy = -dy * secantY * sy + p.camberThrust * camber * load * clamp(1 - s, 0, 1) * surf.grip;
    this.mu = grip * p.muY;
    // rigidez secante: siempre positiva, así el paso implícito nunca pierde estabilidad
    this.stiffness = dx * secantX / kp * (px + damp) / p.relaxationX * radius;
    // el avance del neumático se anula al llegar al límite: el volante "se aligera"
    this.mz = -this.fy * p.pneumaticTrail * clamp(1 - s, -0.15, 1);

    this.heat(dt, speed, slipV, vLat, load, surf);
  }

  private heat(dt: number, speed: number, slipV: number, vLat: number, load: number, surf: SurfaceMaterial): void {
    const t = this.p.thermal, ambient = surf.air, soak = (1 + 1.6 * surf.wet) * (1 + Math.max(0, this.surfaceTemp - VENT[0]) / VENT[1]); // el agua se lleva el calor
    this.slipPower = Math.abs(this.fx * slipV) + Math.abs(this.fy * vLat);
    const q = this.slipPower * 0.55 * surf.heat * this.p.heatGain, flex = this.p.rollingResistance * load * speed * 0.5;
    const exchange = t.conduction * (this.surfaceTemp - this.coreTemp);
    this.surfaceTemp += dt * (q - exchange - soak * t.cooling * (0.35 + 0.045 * speed) * (this.surfaceTemp - ambient)) / t.heatCapacity;
    this.coreTemp += dt * (exchange + flex - t.cooling * 0.12 * (this.coreTemp - ambient)) / t.coreCapacity;
    this.surfaceTemp = clamp(this.surfaceTemp, -30, 260);
    // pasada de temperatura, la goma se deshace mucho antes
    const over = Math.max(0, (this.surfaceTemp - t.optimal) / t.range);
    this.wear = Math.min(1, this.wear + dt * this.slipPower * this.p.wear.rate * (1 + 3 * over * over));
  }
}
