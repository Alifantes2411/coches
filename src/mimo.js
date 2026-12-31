// Qué gomas lleva cada piloto a una carrera y cuándo le conviene cambiarlas por el tiempo: lluvia, nieve o pista que se seca. Las mismas cuentas para los rivales, para lo que te aconseja el equipo y para abrir los boxes. Sin dependencias gráficas.
import { COMPONENTS, Weather, gripOn, vehicleParams } from '../engine/index.ts';
import { withPart } from './parts.js'; import { cielo, hazCielo, suelo } from './cielo.js'; import { TIME } from './boxes.js';
export const LLUVIA = 'Tire_Rain', CADENAS = 'Tire_Snow_Chains', TACOS = 'Tire_Rally_Gravel';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
<<<<<<<< HEAD:src/mimo.js
/** Lo pasada de temperatura que va la goma que peor está: 0 en su punto, 1 fuera de su margen. */
export const pasada = v => { let w = 0; for (const t of v.sim.tyres) { const p = t.p.thermal; w = Math.max(w, (.6 * t.surfaceTemp + .4 * t.coreTemp - p.optimal) / p.range); } return clamp(w, 0, 1); };
/** Lo que cuida las gomas un carácter, de 0 a 1. */
export const mimo = M => clamp((M.wait || 0) * .6 + (M.read ?? .6) * .6 - (M.wild || 0) * .6, 0, 1);
/** × ritmo en curva. En arcade nadie cuida nada: ahí la temperatura no le quita agarre en curva al jugador, y tampoco a ellos. */
export const cuida = (v, M) => { if (v.arcade) return 1; const p = pasada(v); return p < .15 ? 1 : 1 - Math.min(.025, (p - .15) * .06) * mimo(M); };
========
/** Lo que se acorta una vuelta al tener más agarre: con un 10 % más, un 4 % menos. Medido con tools/medir-gomas.mjs. */
export const PESO = .42;
/** Lo que alarga la vuelta un agarre. Por encima del que da una goma normal en seco cada mejora se nota la mitad: en las rectas manda el motor. */
const JUSTO = 1.09; export const tarda = g => (g > JUSTO ? JUSTO + (g - JUSTO) * .47 : g) ** -PESO;
/** Temperatura a la que rueda una goma normal en asfalto seco y en mojado (°C). */
const MARCHA = [55, 29];
const rellena = new Map();
const goma = (id, build, t) => { const k = `${id}|${t}`; let q = rellena.get(k); if (!q) rellena.set(k, q = vehicleParams(id, withPart(id, build, 'tyres', t)).front.tyre); return q; };
/** Lo que da una goma por la temperatura a la que rueda en ese suelo: la de lluvia, en seco, se recalienta, y la slick, en mojado, no llega a calentarse. */
export function calor(y, w) { const t = y.thermal, moja = Math.min(1, Math.max((w.lineWet / .85) ** 1.5, w.lineCover)), q = (MARCHA[0] + (MARCHA[1] - MARCHA[0]) * moja + 16 * (y.heatGain - 1) - t.optimal) / t.range; return Math.max(t.coldGrip, 1 - (1 - t.coldGrip) * q * q); }
/** Agarre de una goma ahora mismo por la trazada, con lo que castiga el agua honda a la que tiene poco dibujo. `tierra`: parte del circuito que es de tierra; `w`: desgaste. */
export function agarre(y, w, tierra = 0, gasto = 0) {
  const on = m => gripOn(y, m.rail ? m.rail[2] : m), g = tierra < 1 ? on(w.materials[0]) : 0, d = tierra ? on(w.materials[4]) : 0;
  return y.muY * (g * (1 - tierra) + d * tierra) * (1 - .16 * clamp(w.water / 3, 0, 1) * (1 - y.tread)) * calor(y, w) * (1 - y.wear.gripLoss * gasto);
}
export const agarreDe = (id, build, t, w, tierra, gasto) => agarre(goma(id, build, t), w, tierra, gasto);
/** La mejor de una lista de tipos para el suelo de ahora. */
export const mejorAhora = (id, build, L, w, tierra) => L.reduce((a, t) => { const v = agarreDe(id, build, t, w, tierra); return !a || v > a[1] ? [t, v] : a; }, null);

/** Cómo estará el suelo a lo largo de una carrera con ese tiempo: [{materials, lineWet, lineCover, water}]. Con el nombre de un cielo, varias carreras de las que hace pensar ese nombre. */
const vistas = new Map();
export function fotos(spec) {
  let L = vistas.get(spec); if (L) return L; L = []; for (const q of typeof spec === 'string' ? [1, 2, 3, 5, 8].map(seed => cielo(spec, { seed, guion: { lluvia: 'sigue', tormenta: 'oleadas', nieve: 'nieva' }[spec] })) : [spec]) { const w = hazCielo(q), T = q.secs || 300; for (let i = 0; i < 8; i++) { for (let j = 0; j < 4; j++) w.update(T / 32); L.push({ materials: w.materials.map(m => m.rail ? { ...m, rail: m.rail.map(r => ({ ...r })) } : m), lineWet: w.lineWet, lineCover: w.lineCover, water: w.water }); } } vistas.set(spec, L); if (vistas.size > 40) vistas.delete(vistas.keys().next().value); return L;
}
/** Lo que agarra una goma en el conjunto de una carrera: pesa más lo que se pierde cuando agarra poco. */
export const media = (id, build, t, spec, tierra = 0) => { const y = goma(id, build, t), L = fotos(spec); return (L.reduce((n, w) => n + tarda(agarre(y, w, tierra)), 0) / L.length) ** (-1 / PESO); };

export class Gomas {
  /** `tierra`: parte de tierra del circuito. */
  constructor(R) {
    this.R = R; this.tierra = R.T.dirt ? R.T.dirt.reduce((n, v) => n + (v ? 1 : 0), 0) / R.T.N : 0; this.abre = false; this.salio = suelo(R.weather); this.look = 0; this.F = []; this.log = [];
  }
  /** Una vez por segundo: ¿ha cambiado el suelo desde la salida? Entonces se abren los boxes para cambiar gomas, también en las carreras cortas. */
  step() {
    const R = this.R, W = R.weather; if (!W.live || R.t < this.look) return; this.look = R.t + 1; const s = suelo(W); if (s !== this.antes) { if (this.antes) this.log.push({ k: s, t: R.t }); this.antes = s; } if (!this.abre && s !== this.salio) { this.abre = true; this.log.push({ k: 'abre', t: R.t }); }
  }
  /** Cómo estará el suelo de aquí al final, a ratos: lo que sabe quien mira bien el cielo. Vale para todos y se rehace cada diez segundos. */
  futuro() {
    const R = this.R, W = R.weather; if (this.F.length && R.t - this.at < 10) return this.F; this.at = R.t; const w = hazCielo(W.spec), left = Math.max(20, (R.laps - (R.order?.[0].v.prog ?? 0) / R.T.len) * this.vuelta()); for (const k of ['t', 'rain', 'wet', 'lineWet', 'cover', 'lineCover', 'fall', 'water']) w[k] = W[k]; const n = 8, L = [];
    for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) w.update(left / n / 4); L.push({ materials: w.materials.map(m => m.rail ? { ...m, rail: m.rail.map(q => ({ ...q })) } : m), lineWet: w.lineWet, lineCover: w.lineCover, water: w.water }); } return this.F = L;
  }
  /** Segundos de una vuelta ahora. */
  vuelta(c) { return c?.last || this.R.order?.[0]?.last || this.R.T.len / 27; }
  /** Segundos que se pierden al entrar a cambiar gomas. */
  parada() { const Q = this.R.T.pit; return this.pierde ??= Q ? TIME.tyres + Math.max(0, (Q.end - Q.wall) * (1 / Q.limit - 1 / 38)) + 20 : 30; }
  /**
   * Lo que gana en lo que queda de carrera cambiando a otras: [{…juego, gana: segundos, sin contar la parada}], de más a menos. `L`: juegos [{t, w}].
   * `mira`: de 0, solo ve cómo está ahora, a 1, sabe lo que va a venir.
   */
  compara(c, L, mira = 1) {
    const id = c.v.id, b = c.v.build, now = c.v.sim.tyres, y0 = now[0].p, w0 = (now[0].wear + now[2].wear) / 2, left = Math.max(0, this.R.laps - c.v.prog / this.R.T.len) * this.vuelta(c), F = this.futuro(), W = this.R.weather;
    const dura = (y, w) => { const f = q => tarda(agarre(y, q, this.tierra, w)); return (1 - mira) * f(W) + mira * F.reduce((n, q) => n + f(q), 0) / F.length; }, a = dura(y0, w0); return L.map(q => ({ ...q, gana: left * (a - dura(goma(id, b, q.t), q.w || 0)) / a })).sort((p, q) => q.gana - p.gana);
  }
  /** Lo que haría un rival en su próxima pasada: el juego que quiere poner, o nada. Mira el cielo mejor quien más sabe; el atrevido aguanta fuera más de la cuenta y el prudente entra enseguida. */
  quiere(c) {
    const { ai } = c, M = ai?.mood || {}, L = (c.juegos || []).filter(t => t !== c.puestas).map(t => ({ t, w: 0 })); if (!L.length) return null; const q = this.compara(c, L, clamp(.15 + .85 * (M.read ?? .6), 0, 1))[0], valor = clamp(1.02 + .28 * (M.ataca ?? .4) + .12 * (M.wild || 0) - .1 * (M.wait || 0), 1, 1.35);
    return q.gana > this.parada() * valor + 1 ? q : null;
  }
  /** El tipo que lleva puesto un coche. */
  puestasDe(c) { return c.v.sim.tyres[0].p.id || c.puestas; }
  build(c, t) { const b = withPart(c.v.id, c.v.build, 'tyres', t), kit = c.v.build?.kit; return kit ? { ...b, kit } : b || {}; }
}
/** Las gomas con las que conviene salir: la mejor de las que tiene para lo que hay en la salida y en el primer tercio de carrera. `L`: tipos. */
export function salida(id, build, L, spec, tierra = 0, mira = .6) {
  if (L.length < 2) return L[0]; const w = hazCielo(spec), N = [], T = spec.secs || 300; const pon = () => N.push(L.map(t => tarda(agarreDe(id, build, t, w, tierra)))); pon(); for (let i = 0; i < 6; i++) { w.update(T / 6); pon(); }
  const nota = i => N[0][i] * (1 - mira) + mira * N.slice(1).reduce((n, q) => n + q[i], 0) / 6; return L[L.reduce((a, t, i) => nota(i) < nota(a) - 1e-6 ? i : a, 0)];
}
export const esRara = t => t === LLUVIA || t === CADENAS, esDe = t => COMPONENTS[t]?.slot === 'tyres'; export { Weather };
>>>>>>>> 8ce06dc571ba9f1d7ac165f140f651d51ff9996f:src/gomas.js
