// La tierra que coge cada rueda al salirse o al pasar por un tramo sin asfaltar, y la que va soltando luego por el asfalto. La misma cuenta para ti y para los rivales: solo se ve, no cambia el agarre. Sin dependencias gráficas.
/** Lo que se pega: 0 nada, 1 tierra, 2 hierba con barro, 3 grava y arena. */
export const PEGA = { nada: 0, tierra: 1, hierba: 2, grava: 3 };
/** Metros para llenarse (en seco y en mojado), y lo máximo que se queda pegado en seco. */
const COGE = [null, [16, 7, .85], [10, 6, .80], [14, 9, .70]];
/** Metros en los que se va la mayor parte: lo suelto que marca el asfalto y lo que sigue pegado a la goma. Con lluvia se lava antes. */
export const DEJA = 42, LIMPIA = 260;
const DE = [0, 0, 2, 3, 1]; // suelo del motor (asfalto, piano, hierba, grava, tierra) → lo que se pega

export class Barro {
  constructor() { this.q = new Float32Array(4); this.suelta = new Float32Array(4); this.k = new Uint8Array(4); this.c = [0, 0, 0]; this.tono = [[0, 0, 0], [.27, .20, .13], [.175, .135, .075], [.36, .31, .23]]; }
  /** Color de la tierra de este circuito (albedo lineal). */
  tierra(c) { if (c) this.tono[1] = [...c]; }
  limpia() { this.q.fill(0); this.suelta.fill(0); this.k.fill(0); }
  /** Un rato de marcha. `suelo[i]` y `pisa[i]`: qué pisa cada rueda y con cuánto peso; `gira[i]`: lo que patina; `agua` 0..1; `nieve`: con el suelo nevado no se pega nada. */
  paso(dt, suelo, pisa, gira, v, agua = 0, nieve = 0) {
    for (let i = 0; i < 4; i++) {
      if (pisa[i] < .06) continue; const k = nieve ? 0 : DE[suelo[i]] || 0, m = (Math.abs(v) + gira[i] * 4) * dt; if (!(m > 0)) continue;
      if (k) { const [seco, mojado, tope] = COGE[k], w = Math.min(1, agua * 1.4), a = 1 - Math.exp(-m / (seco + (mojado - seco) * w)), lleno = tope + (1 - tope) * w; this.k[i] = k; this.q[i] += Math.max(0, lleno - this.q[i]) * a; this.suelta[i] += Math.max(0, lleno - this.suelta[i]) * a; for (let j = 0; j < 3; j++) this.c[j] += (this.tono[k][j] - this.c[j]) * (this.q[i] < .02 ? 1 : Math.min(1, a * 2)); }
      else { this.suelta[i] *= Math.exp(-m / DEJA); this.q[i] *= Math.exp(-m / (LIMPIA * (1 - .55 * Math.min(1, agua)))); if (this.q[i] < .004) this.q[i] = 0; if (this.suelta[i] < .02) this.suelta[i] = 0; }
    }
  }
}
