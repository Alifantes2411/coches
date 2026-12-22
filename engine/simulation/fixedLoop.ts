/** Bucle de paso fijo con acumulador: la física corre siempre a la misma frecuencia, sea cual sea el FPS. */
export class FixedLoop {
  readonly dt: number; // s
  alpha = 0; // 0..1, fracción de tick pendiente: se pasa a `TransformBuffer.interpolate`
  dropped = 0; // s descartados por no llegar (evita la espiral de la muerte)
  private accumulator = 0;

  constructor(tickRate: number, private readonly maxTicks: number, private readonly step: (dt: number) => void) { this.dt = 1 / tickRate; }

  /** Avanza `frame` segundos reales. Devuelve los ticks ejecutados. */
  advance(frame: number): number {
    this.accumulator += Math.max(0, frame);
    let n = 0;
    while (this.accumulator >= this.dt - 1e-12 && n < this.maxTicks) { this.step(this.dt); this.accumulator -= this.dt; n++; }
    if (this.accumulator >= this.dt) { this.dropped += this.accumulator; this.accumulator = 0; }
    this.accumulator = Math.max(0, this.accumulator);
    this.alpha = Math.min(1, this.accumulator / this.dt);
    return n;
  }
  reset(): void { this.accumulator = this.alpha = 0; }
}
