/** Cambio automático de carreras: sube cerca del corte, reduce frenando y recuerda si vas a ritmo. */
import { clamp, lerp } from '../math/scalar.ts';
import type { Gearbox } from '../drivetrain/gearbox.ts';
import type { VehicleParams } from '../types.ts';

export class AutoShift {
  /** 0 = paseo, 1 = a fondo. Sube al instante y tarda unos segundos en olvidarse. */
  demand = 0;
  private hold = 0;

  reset(): void { this.demand = this.hold = 0; }

  /** @param wheelSpeed giro medio de las ruedas motrices según la velocidad del coche (rad/s) */
  update(dt: number, p: VehicleParams['engine'], box: Gearbox, throttle: number, brake: number, wheelSpeed: number, slipping: boolean): void {
    this.demand = Math.max(this.demand - dt / 5, throttle, brake * 0.9);
    this.hold = Math.max(0, this.hold - dt);
    if (box.gear <= 0 || box.shifting || this.hold > 0) return;
    const at = (g: number): number => wheelSpeed * box.ratioOf(g);
    const up = lerp(p.redline * 0.52, p.redline * 0.985, clamp(this.demand, 0, 1));
    if (box.gear < box.count && at(box.gear) > up && !slipping && (brake < 0.05 || at(box.gear) > p.limiter)) this.shift(box, box.gear + 1);
    else if (box.gear > 1 && at(box.gear - 1) < lerp(p.redline * 0.34, p.redline * 0.86, clamp(this.demand, 0, 1))) this.shift(box, box.gear - 1);
  }
  private shift(box: Gearbox, gear: number): void { if (box.request(gear)) this.hold = 0.35; }
}
