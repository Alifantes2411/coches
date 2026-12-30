// Fluidez automática: mide cuántos fotogramas llegan tarde y por qué (tarjeta gráfica o procesador), y elige el escalón de calidad que tu equipo aguanta. Cuentas sin gráficos: las aplica main.js.
export const TIERS = ['ultra', 'alto', 'medio', 'bajo'];
/** Lo que pide cada calidad a la tarjeta, con Ultra como 1, y lo que de eso no depende de la resolución. */
const PESO = { ultra: 1, alto: .68, medio: .36, bajo: .24 }, FIJO = .25, PASOS = { ultra: [1, .85], alto: [1, .85, .75], medio: [1, .85, .7], bajo: [1, .85, .7, .57] };
/** Escalones de mejor a peor: [calidad, resolución interna, peso]. Con una calidad elegida a mano solo cambia la resolución. */
export function escalera(gfx) { return gfx === 'auto' ? TIERS.flatMap(k => PASOS[k].map(p => [k, p, PESO[k] * (FIJO + (1 - FIJO) * p * p)])).filter((e, i, L) => L.slice(0, i).every(o => o[2] > e[2])) : [1, .9, .8, .7, .6].map(p => [gfx, p, (PESO[gfx] || 1) * (FIJO + (1 - FIJO) * p * p)]); }
/** El mejor escalón que, si en el `i` se tarda `ms`, no pasa de `max`. */
export function cabe(L, i, ms, max) { const j = L.findIndex(e => ms * e[2] / L[i][2] <= max); return j < 0 ? L.length - 1 : j; }
const VENTANA = 1.5, TARDE = 1.35, LLENO = .85, SOBRA = .66; // s que se miran cada vez; desde cuántas veces lo previsto un fotograma llega tarde; parte del tiempo que se ocupa al bajar, y la que como mucho se puede ocupar para subir

export class Fluidez {
  /** `i`: escalón de partida; `fps`: los que se buscan. */
  constructor(L, i = 0, fps = 60) { this.L = L; this.i = Math.min(L.length - 1, Math.max(0, i | 0)); this.fps = fps; this.sinCpu = false; this.prueba = null; this.limpio = 0; this.peorGpu = 0; this.vacia(2); }
  /** Olvida lo medido y deja pasar `calma` segundos: tras un cambio, una pausa o una salida, los primeros fotogramas no cuentan. */
  vacia(calma = 1) { this.calma = Math.max(this.calma || 0, calma); this.t = this.n = this.malo = this.gpu = this.ng = 0; this.seguidas = 0; }
  /** Un fotograma de `dt` segundos; `gpu`: ms de la tarjeta, si se saben. Devuelve el escalón nuevo, o -1 si no hay que tocar nada. En carrera solo se baja. */
  mide(dt, gpu) {
    if (!(dt > 0) || dt > .3) return -1; if (this.calma > 0) { this.calma -= dt; return -1; } const P = 1 / this.fps; this.t += dt; this.n++; if (dt > P * TARDE) this.malo++; if (gpu > 0) { this.gpu += gpu; this.ng++; } if (this.t < VENTANA || this.n < 8) return -1;
    const parte = this.malo / this.n, medio = this.t / this.n * 1000, g = this.ng > 3 ? this.gpu / this.ng : 0, s = this.seguidas, dura = this.t; this.t = this.n = this.malo = this.gpu = this.ng = 0; if (g) this.peorGpu = Math.max(this.peorGpu, g);
    if (this.prueba) { const q = this.prueba; this.prueba = null; if (parte > q.parte * .7) { this.sinCpu = true; this.limpio = 0; return this.pasa(q.i); } } // aligerar no ha servido: el freno no es la imagen, y se devuelve
    if (parte < .08) { this.seguidas = 0; this.limpio += dura; return -1; } this.limpio = 0; if (parte < .35 && s < 1) { this.seguidas = s + 1; return -1; } this.seguidas = 0; if (this.i >= this.L.length - 1) return -1; const max = P * 1000 * LLENO;
    if (g && g < P * 1000 * .7) { if (this.sinCpu) return -1; const j = this.L.findIndex((e, j) => j > this.i && e[0] !== this.L[this.i][0]); if (j < 0) return -1; this.prueba = { i: this.i, parte }; return this.pasa(j); } // va sobrada la tarjeta: es el procesador, y solo ayuda dibujar menos cosas
    return this.pasa(Math.max(this.i + 1, cabe(this.L, this.i, g || medio, max)));
  }
  pasa(j) { this.i = j; this.peorGpu = 0; this.vacia(1.2); return j; }
  /** Entre carreras, con la pantalla de carga puesta: si sobra tiempo, un poco más de calidad. Sin medida de la tarjeta se prueba un solo escalón, y no se repite si ya falló. */
  sube() {
    const antes = this.i, P = 1000 / this.fps; if (this.limpio > 45 && this.i > 0) { if (this.peorGpu) { while (this.i > 0 && this.peorGpu * this.L[this.i - 1][2] / this.L[antes][2] <= P * SOBRA) this.i--; } else if (this.techo === undefined || this.i - 1 >= this.techo) this.i--; } if (this.i < antes) this.subio = this.i; this.limpio = this.peorGpu = 0; this.sinCpu = false; this.prueba = null; this.seguidas = 0; this.vacia(2); return this.i;
  }
  /** Al acabar: si tras subir ha habido que bajar, ese escalón queda descartado. */
  cierra() { if (this.subio !== undefined && this.i > this.subio) this.techo = this.subio + 1; this.subio = undefined; }
}

/** Cronómetro de la tarjeta gráfica, si el navegador lo deja usar: mide uno de cada cuatro fotogramas y da el resultado unos fotogramas después, sin esperar. */
export class RelojGPU {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.L = []; this.libres = []; this.n = 0; this.abierto = null; }
  abre() { if (!this.x || this.n++ % 4 || this.L.length > 6) return; const q = this.libres.pop() || this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); this.abierto = q; }
  cierra() { if (!this.abierto) return; this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.L.push(this.abierto); this.abierto = null; }
  /** Milisegundos del último fotograma medido, o 0 si no hay ninguno nuevo. */
  lee() { const gl = this.gl; if (!this.L.length || !gl.getQueryParameter(this.L[0], gl.QUERY_RESULT_AVAILABLE)) return 0; const q = this.L.shift(), malo = gl.getParameter(this.x.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); this.libres.push(q); return malo ? 0 : ns / 1e6; }
}
