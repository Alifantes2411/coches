// Movimiento con masa: muelle amortiguado exacto (igual a 30 que a 144 imágenes por segundo) y ruido suave para vibraciones.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Fracción que se acerca un valor filtrado a su destino en `dt` con constante de tiempo `tau`. */
export const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

export class Spring {
  /** `hz`: frecuencia natural; `damping`: 1 vuelve sin rebote, por debajo rebota. */
  constructor(hz, damping, x = 0) { this.hz = hz; this.damping = damping; this.x = x; this.v = 0; }
  reset(x = 0) { this.x = x; this.v = 0; }
  /** Empujón que, desde el reposo, lleva el muelle hasta `peak` más o menos. */
  kick(peak) { this.v += peak * this.hz * 2 * Math.PI * Math.exp(.9 * Math.min(1, this.damping)); }
  step(dt, target = 0) { // solución analítica del oscilador: nunca explota, sea cual sea dt
    const w = 2 * Math.PI * this.hz, z = this.damping, y = this.x - target, v = this.v;
    if (z < .999) { const s = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(s * dt), n = Math.sin(s * dt), b = (v + z * w * y) / s; this.x = target + e * (y * c + b * n); this.v = e * (v * c - (z * w * b + y * s) * n); }
    else { const e = Math.exp(-w * dt), b = v + w * y; this.x = target + (y + b * dt) * e; this.v = (v - w * b * dt) * e; }
    return this.x;
  }
}

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
/** Ruido continuo de -1 a 1 con unas `t` variaciones por unidad; `seed` separa canales. */
export function noise(t, seed) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f), a = hash(i + seed * 57.31); return a + (hash(i + 1 + seed * 57.31) - a) * u; }
