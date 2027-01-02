// El sonido del taller: pistola de impacto, soldadura, martillo, grúa, chispazos, claxon… Todo se fabrica al momento, sin archivos. Qué suena y cuándo lo decide brio.js.
/** Cada sonido son capas: [clase, retraso, lo que dura, frecuencia al empezar, al acabar, fuerza, filtro].
 *  Clases: 'r', ruido filtrado (el último número es lo estrecho que es) · 's', 't', 'q' y 'w', onda redonda, triangular, cuadrada o de sierra · 'm', metal que resuena. */
export const SONIDOS = {
  // tuercas
  carraca: [['r', 0, .018, 3400, 2600, .22, 5], ['q', 0, .012, 900, 600, .05]],
  clavada: [['m', 0, .55, 620, 620, .30], ['r', 0, .05, 2600, 900, .5, .8], ['s', 0, .16, 150, 60, .55], ['t', .05, .22, 1240, 1240, .10]],
  apretada: [['m', 0, .28, 430, 430, .24], ['r', 0, .04, 1900, 800, .4, .9], ['s', 0, .11, 120, 60, .4]],
  floja: [['r', 0, .10, 520, 240, .4, 1.2], ['s', 0, .14, 110, 48, .4], ['m', .02, .10, 210, 190, .12]],
  crac: [['r', 0, .05, 4200, 1500, .9, .6], ['m', 0, .5, 300, 262, .34], ['s', 0, .3, 130, 34, .8], ['r', .07, .22, 900, 260, .4, .8], ['m', .17, .24, 980, 940, .12], ['m', .30, .18, 1240, 1200, .07]],
  // ruedas
  pistola: [['w', 0, .17, 165, 250, .20], ['q', 0, .17, 46, 58, .24], ['r', 0, .17, 1500, 2400, .42, 1.1], ['r', .17, .10, 3800, 5200, .16, .7], ['m', .01, .09, 760, 760, .10]],
  resbala: [['r', 0, .09, 2800, 4300, .4, 3], ['m', .05, .34, 340, 318, .28], ['s', .05, .13, 140, 60, .45]],
  rueda: [['s', 0, .26, 105, 40, .95], ['r', 0, .12, 300, 120, .7, .7], ['r', .14, .07, 700, 300, .3, .9], ['s', .15, .14, 88, 42, .5]],
  gato: [['r', 0, .34, 2600, 700, .26, .6], ['s', .26, .28, 92, 34, 1], ['r', .26, .10, 420, 160, .6, .7], ['m', .28, .30, 180, 172, .14]],
  // buscar la avería
  mira: [['r', 0, .02, 2400, 1800, .3, 3], ['t', .03, .07, 760, 820, .12]],
  bip: [['q', 0, .06, 1180, 1180, .08], ['q', .11, .09, 1570, 1570, .08]],
  bocina: [['w', 0, .30, 415, 415, .13], ['w', 0, .30, 523, 523, .13], ['w', .40, .16, 415, 415, .13], ['w', .40, .16, 523, 523, .13]],
  llave: [0, .13, .26, .39].map(t => ['w', t, .10, 92, 74, .26]).concat([0, .13, .26, .39].map(t => ['r', t, .09, 620, 420, .22, 1.2])),
  clonc: [['s', 0, .15, 128, 62, .6], ['r', 0, .05, 760, 340, .34, 1], ['m', .01, .20, 250, 242, .14]],
  arranque: [['w', 0, .10, 92, 76, .24], ['w', .13, .10, 94, 78, .24], ['w', .26, .75, 62, 148, .42], ['q', .26, .75, 31, 74, .24], ['r', .26, .6, 380, 1100, .32, .7], ['t', .30, .12, 784, 784, .14], ['t', .42, .30, 1175, 1175, .14]],
  vapor: [['s', 0, .24, 96, 36, .85], ['r', 0, .9, 3200, 1100, .45, .5], ['r', 0, .07, 700, 260, .5, .8], ['w', .05, .5, 130, 44, .2]],
  // soldar
  chispazo: [['r', 0, .05, 5200, 2400, .6, .7], ['r', .04, .09, 3600, 1500, .4, 1.4], ['q', 0, .09, 110, 62, .16]],
  // poner a punto
  tornillo: [['r', 0, .016, 3000, 2200, .26, 4], ['t', 0, .03, 520, 480, .10]],
  petardeo: [['r', 0, .07, 1100, 420, .75, .7], ['s', 0, .11, 128, 48, .6], ['r', .02, .03, 3200, 2200, .2, .8]],
  // montar de memoria
  encaja: [['m', 0, .16, 560, 560, .16], ['r', 0, .03, 2100, 1200, .3, 1.4], ['s', 0, .08, 150, 84, .3]],
  nota: [['t', 0, .24, 330, 330, .22], ['s', 0, .24, 660, 660, .08]],
  cae: [['m', 0, .22, 720, 690, .22], ['r', 0, .05, 1700, 700, .4, .9], ['m', .13, .17, 860, 830, .13], ['m', .22, .12, 940, 910, .08], ['s', 0, .12, 130, 60, .4]],
  derrumbe: [['s', 0, .42, 105, 30, 1], ['r', 0, .32, 900, 220, .7, .5], ['m', 0, .5, 260, 236, .3], ['m', .09, .36, 540, 508, .2], ['m', .19, .30, 790, 748, .16], ['m', .31, .24, 980, 940, .11], ['r', .15, .08, 1900, 900, .3, .9], ['m', .45, .2, 1150, 1120, .07]],
  motorlisto: [['r', 0, .03, 2400, 1500, .34, 2], ['r', .07, .03, 2700, 1700, .34, 2], ['r', .14, .03, 3000, 1900, .34, 2], ['m', .21, .5, 660, 660, .24], ['s', .21, .14, 140, 62, .5], ['t', .23, .14, 659, 659, .14], ['t', .35, .30, 988, 988, .14]],
  // bollos
  martillo: [['m', 0, .30, 236, 226, .34], ['s', 0, .15, 190, 82, .6], ['r', 0, .025, 2900, 1500, .5, 1]],
  plop: [['s', 0, .13, 150, 430, .6], ['r', 0, .02, 1700, 900, .24, 1], ['m', .05, .28, 330, 336, .12]],
  cruje: [['r', 0, .10, 740, 980, .34, 9], ['w', 0, .10, 118, 92, .12], ['r', .06, .05, 1500, 1200, .2, 7]],
  // mostrador
  campanilla: [['m', 0, .7, 1560, 1560, .13], ['m', .13, .6, 1240, 1240, .10]],
  sello: [['s', 0, .11, 160, 58, .75], ['r', 0, .035, 900, 420, .5, .9], ['m', .09, .36, 2080, 2080, .09], ['m', .15, .34, 2620, 2620, .07]],
  claxon: [['w', 0, .13, 350, 350, .16], ['w', 0, .13, 440, 440, .16], ['w', .18, .36, 350, 342, .18], ['w', .18, .36, 440, 430, .18]],
  // cables
  giro: [['r', 0, .02, 2600, 1700, .26, 3], ['q', 0, .02, 320, 260, .06]],
  apagon: [['w', 0, .34, 190, 38, .26], ['r', 0, .05, 3600, 1200, .4, .8], ['s', .05, .2, 90, 36, .5]],
  luz: [['r', 0, .05, 4600, 2600, .4, .7], ['w', .03, .5, 100, 200, .14], ['t', .10, .14, 784, 784, .15], ['t', .22, .14, 988, 988, .15], ['t', .34, .42, 1319, 1319, .15]],
  // pintar
  pasada: [['r', 0, .30, 5200, 1900, .24, .5], ['t', .10, .10, 880, 880, .10], ['t', .19, .18, 1175, 1175, .10]],
  salpica: [['r', 0, .07, 1300, 480, .4, 1.1], ['s', 0, .07, 260, 120, .28]],
  // grúa
  cadena: [['m', 0, .09, 1380, 1340, .12], ['m', .04, .08, 1640, 1600, .08], ['r', 0, .03, 3000, 2200, .14, 2]],
  posa: [['s', 0, .32, 94, 38, .95], ['r', 0, .08, 480, 190, .5, .7], ['m', .02, .42, 290, 286, .22], ['r', .16, .03, 2400, 1700, .28, 2], ['m', .20, .30, 720, 720, .13]],
  golpazo: [['s', 0, .42, 88, 28, 1], ['r', 0, .18, 700, 190, .8, .6], ['m', 0, .5, 210, 192, .32], ['r', .10, .20, 1500, 500, .3, .7]],
  // para todos
  empieza: [['r', 0, .22, 900, 2400, .24, .6], ['m', .16, .24, 480, 480, .13], ['s', .16, .12, 130, 64, .4]],
  lejos: [['m', 0, .30, 510, 500, .05], ['r', 0, .03, 1100, 700, .05, 1]],
  latido: [['s', 0, .12, 74, 42, .85], ['s', .14, .10, 62, 38, .55], ['r', 0, .012, 2600, 2000, .10, 4]],
  racha: [['t', 0, .09, 440, 440, .13], ['s', .05, .16, 880, 880, .09]],
  rachon: [['t', 0, .10, 523, 523, .15], ['t', .08, .10, 659, 659, .15], ['t', .16, .10, 784, 784, .15], ['m', .24, .5, 1046, 1046, .14]],
  // el final
  perfecto: [['s', 0, .30, 110, 36, .9], ['m', 0, .6, 520, 520, .24], ['t', .12, .14, 523, 523, .17], ['t', .25, .14, 659, 659, .17], ['t', .38, .14, 784, 784, .17], ['t', .51, .55, 1046, 1046, .19], ['m', .51, .8, 1046, 1046, .14]],
  bueno: [['s', 0, .24, 110, 42, .8], ['m', 0, .36, 420, 420, .2], ['t', .12, .14, 523, 523, .15], ['t', .25, .40, 784, 784, .16]],
  pasable: [['s', 0, .20, 100, 46, .65], ['r', 0, .05, 500, 260, .34, .8], ['t', .12, .26, 440, 440, .12]],
  desastre: [['s', 0, .44, 92, 28, 1], ['r', 0, .28, 800, 200, .6, .5], ['w', .14, .24, 196, 185, .13], ['w', .40, .5, 147, 104, .14]],
};
/** Sonidos que duran mientras dura algo. [fuerza, lo que tarda en subir]. */
export const FONDOS = { arco: [.34, .025], chapa: [.60, .05], zumbido: [.07, .12], spray: [.24, .04], grua: [.30, .07] };
/** Para que todos se oigan parecido: por cuánto se multiplica cada uno, medido. */
const MEZCLA = { bip: 2.4, bocina: 2.2, claxon: 1.9, cruje: 4, nota: 1.5, racha: 1.7, llave: 1.6, campanilla: 1.3, carraca: 1.5, crac: .75, derrumbe: .72, golpazo: .75, vapor: .8, desastre: .8 };
const ONDA = { s: 'sine', t: 'triangle', q: 'square', w: 'sawtooth' }, PARCIALES = [[1, 1, 1], [2.76, .6, .62], [5.4, .34, .4], [8.93, .16, .26]]; // lo que suena una barra de metal: partes que no casan entre sí
export class SonidoTaller {
  /** `audio`: función que da {ctx, out} del sonido del juego; `t`: los ajustes (volShop, de 0 a 1,5). */
  constructor(audio, t) { this.audio = audio; this.t = t; this.F = {}; }
  /** Prepara el ruido y el eco del local. Devuelve el contexto, o nada si el navegador aún no deja sonar. */
  listo() {
    const { ctx: c, out } = this.audio() || {}; if (!c || !out) return null; if (this.c === c) return c; this.c = c; this.F = {};
    const sr = c.sampleRate, n = this.ruido = c.createBuffer(1, sr * 2, sr), d = n.getChannelData(0); let s = 23; const R = () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1; for (let i = 0; i < d.length; i++) d[i] = R();
    const e = c.createBuffer(2, Math.round(sr * .55), sr); for (let ch = 0; ch < 2; ch++) { const q = e.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / sr; lp += (R() - lp) * (.5 * Math.exp(-t * 5) + .05); q[i] = t < .008 ? 0 : lp * Math.exp(-t * 9) * .5; } }
    this.sale = c.createGain(); this.sale.connect(out); const eco = c.createConvolver(), g = c.createGain(); eco.buffer = e; g.gain.value = .55; this.sale.connect(eco); eco.connect(g); g.connect(out); return c; // una nave con techo de chapa
  }
  /** Un sonido suelto. `vol`, de 0 a 1; `tono`, 1 es el suyo. */
  uno(k, vol = 1, tono = 1) {
    const L = SONIDOS[k], v = vol * (this.t?.volShop ?? 1) * (MEZCLA[k] || 1); if (!L || v < .01) return; const c = this.listo(); if (!c) return; const t0 = c.currentTime + .004;
    for (const [q, d, dur, f0, f1, a, w = 1] of L) { const t = t0 + d; if (q === 'm') for (const [x, y, z] of PARCIALES) { if (f0 * tono * x < 14000) this.onda('sine', t, dur * z, f0 * tono * x, f1 * tono * x, a * y * v); } else if (ONDA[q]) this.onda(ONDA[q], t, dur, f0 * tono, f1 * tono, a * v); else this.soplo(t, dur, f0 * tono, f1 * tono, a * v, w); }
  }
  sube(t, dur, a) { const g = this.c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(a, t + Math.min(.004, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(this.sale); return g; }
  onda(tipo, t, dur, f0, f1, a) { const o = this.c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.connect(this.sube(t, dur, a)); o.start(t); o.stop(t + dur + .02); }
  soplo(t, dur, f0, f1, a, q) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = this.ruido; b.type = 'bandpass'; b.Q.value = q; const top = c.sampleRate * .45; b.frequency.setValueAtTime(Math.min(top, f0), t); b.frequency.exponentialRampToValueAtTime(Math.min(top, Math.max(30, f1)), t + dur); s.connect(b); b.connect(this.sube(t, dur, a * 1.6)); s.start(t, (t * 7.3) % 1.5); s.stop(t + dur + .02); }
  /** Uno que dura: hay que pedirlo en cada fotograma. Si se deja de pedir (pausa, otra ventana), se apaga solo en unas décimas. */
  fondo(k, nivel, tono = 1) {
    const D = FONDOS[k]; if (!D) return; if (nivel < .01 && !this.F[k]) return; const c = this.listo(); if (!c) return; const f = this.F[k] ||= this.monta(k), t = c.currentTime, a = Math.min(1, nivel) * D[0] * (this.t?.volShop ?? 1); f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(a, t, D[1]); f.g.gain.setTargetAtTime(0, t + .25, .05); for (const [p, v] of f.T) p.setTargetAtTime(v * tono, t, .04);
  }
  monta(k) {
    const c = this.c, g = c.createGain(), T = []; g.gain.value = 0; g.connect(this.sale);
    const onda = (tipo, f, a, to = g) => { const o = c.createOscillator(), q = c.createGain(); o.type = tipo; o.frequency.value = f; q.gain.value = a; o.connect(q); q.connect(to); o.start(); T.push([o.frequency, f]); return o; }, soplo = (tipo, f, Q, a, to = g, v = 1) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), q = c.createGain(); s.buffer = this.ruido; s.loop = true; s.playbackRate.value = v; b.type = tipo; b.frequency.value = f; b.Q.value = Q; q.gain.value = a; s.connect(b); b.connect(q); q.connect(to); s.start(); T.push([b.frequency, f]); return q; };
    const parte = (to, a) => { const q = c.createGain(); q.gain.value = 1 - a; q.connect(to); return q; }, mueve = (p, tipo, f, a) => { const o = c.createOscillator(), q = c.createGain(); o.type = tipo; o.frequency.value = f; q.gain.value = a; o.connect(q); q.connect(p); o.start(); };
    if (k === 'arco') { const m = parte(g, .5); mueve(m.gain, 'square', 47, .28); mueve(m.gain, 'sawtooth', 31, .22); soplo('bandpass', 4300, .6, 1.5, m); soplo('bandpass', 1900, 1.2, .7, m, .7); onda('sawtooth', 100, .16); } // el chisporroteo va a golpes
    if (k === 'chapa') { const m = parte(g, .4); mueve(m.gain, 'sawtooth', 19, .4); soplo('bandpass', 620, 11, 3.2, m); soplo('bandpass', 1480, 14, 2, m); onda('sawtooth', 58, .22, m); }
    if (k === 'zumbido') { onda('sawtooth', 100, .5); onda('sine', 200, .6); onda('sine', 50, .5); }
    if (k === 'spray') { soplo('bandpass', 5200, .5, 1.3); soplo('bandpass', 2300, .8, .5); }
    if (k === 'grua') { const m = parte(g, .25); mueve(m.gain, 'square', 23, .25); onda('sawtooth', 96, .5, m); onda('square', 193, .22, m); soplo('bandpass', 1300, 2, .5, m); }
    return { g, T };
  }
}
