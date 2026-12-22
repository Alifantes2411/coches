/** Motor de combustión: par por interpolación de régimen, retención, ralentí y corte de inyección. */
import { clamp } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

export class Engine {
  speed: number; // rad/s
  torque = 0; // N·m netos en el volante motor
  cutting = false; // corte de inyección activo

  constructor(private readonly p: VehicleParams['engine']) { this.speed = p.idle; }

  /** Calcula el par neto para este paso. No integra: el giro se resuelve junto al embrague. */
  update(throttle: number, ignition: boolean): number {
    const { p, speed } = this;
    if (speed > p.limiter) this.cutting = true;
    else if (speed < p.limiter * 0.985) this.cutting = false;
    // regulador de ralentí: abre lo justo para no calarse
    const idle = clamp(((p.idle - speed) / p.idle) * 6 + 0.12, 0, 0.8);
    const open = this.cutting || !ignition ? 0 : clamp(Math.max(throttle, idle), 0, 1);
    this.torque = open * p.torque.at(speed) - (1 - open) * p.friction.at(speed);
    return this.torque;
  }
}
