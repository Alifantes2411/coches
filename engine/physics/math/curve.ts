/** Curva por puntos con interpolación cúbica monótona (Fritsch-Carlson): no inventa picos entre muestras. */
export class Curve {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  private readonly ms: Float64Array;

  constructor(points: ReadonlyArray<readonly [number, number]>) {
    const n = points.length;
    this.xs = Float64Array.from(points, p => p[0]);
    this.ys = Float64Array.from(points, p => p[1]);
    this.ms = new Float64Array(n);
    const d = new Float64Array(Math.max(1, n - 1));
    for (let i = 0; i < n - 1; i++) d[i] = (this.ys[i + 1] - this.ys[i]) / (this.xs[i + 1] - this.xs[i]);
    for (let i = 0; i < n; i++) {
      if (i === 0) this.ms[i] = d[0];
      else if (i === n - 1) this.ms[i] = d[n - 2];
      else this.ms[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    }
  }

  /** Fuera del rango devuelve el valor del extremo. */
  at(x: number): number {
    const { xs, ys, ms } = this, n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (xs[i + 1] < x) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + ms[i] * h * (t3 - 2 * t2 + t) + ys[i + 1] * (3 * t2 - 2 * t3) + ms[i + 1] * h * (t3 - t2);
  }
}
