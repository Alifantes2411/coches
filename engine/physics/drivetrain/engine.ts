/** Motor: par por interpolación de régimen, llenado con retardo (admisión o turbo), apoyo eléctrico, retención, ralentí y corte. */
import { clamp, lowPass } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

export class Engine {
  speed: number; // rad/s
  torque = 0; // N·m netos en el volante motor
  cutting = false; // corte de inyección activo
  fill = 0; // 0..1: llenado de la admisión o presión del turbo
  consumed = 0; // L o kWh gastados, según el motor

  constructor(private readonly p: VehicleParams['engine']) { this.speed = p.idle; }

  /** Calcula el par neto para este paso. No integra el giro: se resuelve junto al embrague. */
  update(throttle: number, ignition: boolean, dt = 1 / 480): number {
    const { p, speed } = this;
    if (speed > p.limiter) this.cutting = true;
    else if (speed < p.limiter * 0.985) this.cutting = false;
    // regulador de ralentí: abre lo justo para no calarse (un eléctrico se queda parado)
    const idle = p.idle > 0 ? clamp(((p.idle - speed) / p.idle) * 6 + 0.12, 0, 0.8) : 0;
    const open = this.cutting || !ignition ? 0 : clamp(Math.max(throttle, idle), 0, 1);
    // al abrir gas llena con retardo; al cerrar, el par cae al momento pero la presión tarda en perderse
    this.fill += (open - this.fill) * lowPass(dt, open > this.fill ? p.response : Math.max(0.05, p.response * 0.45));
    const total = p.torque.at(speed), lagged = (total - (p.electric ? p.electric.at(speed) : 0)) * p.laggedShare;
    this.torque = open * (total - lagged) + Math.min(open, this.fill) * lagged - (1 - open) * p.friction.at(speed);
    const kWh = this.torque * speed * dt / 3.6e6;
    this.consumed += kWh > 0 ? kWh * p.consumption : kWh * p.recovery;
    return this.torque;
  }
}
