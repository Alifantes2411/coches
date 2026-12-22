/** Caja de cambios manual pilotada: corte de par, cambio de relación y reenganche del embrague. */
import type { VehicleParams } from '../types.ts';

const ENGAGE_TIME = 0.10; // s que tarda en volver a acoplar

export class Gearbox {
  gear = 1; // -1 marcha atrás, 0 punto muerto, 1..n
  timer = 0; // s que quedan de cambio
  private engage = 1; private target = 1;

  constructor(private readonly p: VehicleParams['gearbox']) {}

  get count(): number { return this.p.ratios.length; }
  get shifting(): boolean { return this.timer > 0; }
  /** 0..1: cuánto deja pasar el embrague por culpa del cambio. */
  get engagement(): number { return this.timer > 0 ? 0 : this.engage; }
  get nextGear(): number { return this.timer > 0 ? this.target : this.gear; }

  ratioOf(gear: number): number {
    return gear === 0 ? 0 : (gear < 0 ? -this.p.reverse : this.p.ratios[gear - 1]) * this.p.final;
  }
  get ratio(): number { return this.shifting ? 0 : this.ratioOf(this.gear); }

  request(gear: number): boolean {
    if (this.shifting || gear === this.gear || gear < -1 || gear > this.count) return false;
    this.target = gear; this.timer = this.p.shiftTime; this.engage = 0;
    return true;
  }
  force(gear: number): void { this.gear = this.target = gear; this.timer = 0; this.engage = 1; }

  update(dt: number): void {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) { this.timer = 0; this.gear = this.target; }
    } else if (this.engage < 1) this.engage = Math.min(1, this.engage + dt / ENGAGE_TIME);
  }
}
