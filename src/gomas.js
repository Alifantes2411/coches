// Qué goma conviene: lo que tarda cada una con el suelo como está y como va a estar, con cuál sale cada piloto y cuándo compensa parar a cambiarla. La misma cuenta para ti y para los rivales. Sin dependencias gráficas.
import { CARS, COMPONENTS, partIds } from '../engine/index.ts';
import { withPart } from './parts.js';
export const RAIN = 'Tire_Rain';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Lo que dura una vuelta con cada goma según lo mojado que está el suelo (WET), en veces la de calle en seco. Medido con un rival solo, un utilitario y un trasera de 300 CV, en dos circuitos: node tools/run.mjs lluvia medir. */
const WET = [0, .28, .75, 1], LAP = {
  Tire_Eco_Hard: [1.023, 1.069, 1.150, 1.219], Tire_AllSeason: [1.012, 1.038, 1.081, 1.114], Tire_Comfort_Standard: [1, 1.044, 1.108, 1.158], Tire_Sport_Street: [.972, 1.022, 1.095, 1.153],
  Tire_SemiSlick_Track: [.954, 1.043, 1.182, 1.301], Tire_Slick_Race: [.943, 1.082, 1.348, 1.625], Tire_Rally_Gravel: [1.022, 1.050, 1.098, 1.139], [RAIN]: [1.044, 1.033, 1.064, 1.089],
};
/** Desde lo mojado que está el suelo (0..1) hasta el que con la de seco se va mejor; por encima, con la de lluvia. */
export const CROSS = .32;
/** Una vuelta con esa goma, en veces la de calle nueva y en seco. `wet`: lo mojado que está el suelo; `wear`: desgaste, los dos de 0 a 1. */
export function lapK(t, wet, wear = 0) {
  const L = LAP[t] || LAP.Tire_Comfort_Standard, i = wet < WET[1] ? 0 : wet < WET[2] ? 1 : 2, f = clamp((wet - WET[i]) / (WET[i + 1] - WET[i]), 0, 1);
  return (L[i] + (L[i + 1] - L[i]) * f) * (1 + .3 * (COMPONENTS[t]?.wearGripLoss ?? .2) * (wear + .6 * smooth(.6, 1, wear)));
}
/** La goma que lleva un montaje. */
export const tyreOf = (id, build) => partIds(CARS[id], build).tyres;
/** El mismo coche con otras gomas y todo lo demás igual. */
export const shod = (id, build, t) => { const b = withPart(id, build, 'tyres', t); return build?.kit ? { ...b, kit: build.kit } : b; };
/** Las gomas que puede montar un rival en la carrera: las suyas y, si las tiene, las de lluvia. */
export const setsFor = (id, build, wets = true) => { const own = tyreOf(id, build), L = [{ t: own, build: build || { parts: {} } }]; if (wets && own !== RAIN) L.push({ t: RAIN, build: shod(id, build, RAIN) }); return L; };

/** El mejor plan con una parada como mucho: {k: vueltas hasta parar, o -1 si no compensa; to: goma que se pone; gain: segundos que gana frente a seguir como va}.
 *  `now`: goma puesta; `wear`: su desgaste; `L`: las que puede montar, [{t, w}]; `laps`: vueltas que quedan; `wetAt(i)`: lo mojado que estará el suelo dentro de i vueltas; `lapT`: segundos por vuelta de referencia; `cost`: lo que se pierde parando; `must`: vuelta en la que tiene que haber parado sí o sí (gasolina). */
export function plan({ now, wear = 0, L, laps, wetAt, lapT, cost, must = Infinity, eat = .02 }) {
  const n = Math.max(1, Math.ceil(laps - .05)), W = Array.from({ length: n }, (_, i) => wetAt(i + .5)), part = i => i === n - 1 ? laps - (n - 1) : 1, run = (t, w, a, b) => { let s = 0; for (let i = a; i < b; i++) s += lapK(t, W[i], Math.min(1, w + eat * (i - a))) * part(i); return s * lapT; };
  const stay = must < laps ? Infinity : run(now, wear, 0, n); let best = { k: -1, to: null, t: stay };
  for (let k = 0; k < n && k <= must; k++) { const until = run(now, wear, 0, k) + cost; for (const q of L) { const t = until + run(q.t, q.w || 0, k, n); if (t < best.t - 1e-6) best = { k, to: q, t }; } }
  return { ...best, gain: stay - best.t };
}
/** Con cuál salir: la que menos tarda contando con que se puede parar una vez. */
export function first({ L, laps, wetAt, lapT, cost }) { return L.map(q => { const p = plan({ now: q.t, wear: q.w || 0, L, laps, wetAt, lapT, cost }); return [q, p.t]; }).reduce((a, b) => b[1] < a[1] - .5 ? b : a)[0]; }
/** Gomas blandas de clasificación: agarran algo más y duran un par de vueltas buenas. `gana`: lo que se queda una vuelta con ellas (medido con la IA: node tools/run.mjs clasificacion medir); los tiempos de los rivales se bajan lo mismo, porque ellos también las llevan. */
export const QUALI = { grip: 1.04, wear: 3, gana: .9912 };
export function blandas(v) { for (const t of v.sim.tyres) { t.p = { ...t.p, muX: t.p.muX * QUALI.grip, muY: t.p.muY * QUALI.grip, wear: { ...t.p.wear, rate: t.p.wear.rate * QUALI.wear } }; t.wear = t.worn = 0; } v.p = { ...v.p, grip: v.p.grip * QUALI.grip, stop: v.p.stop * QUALI.grip }; v.blandas = true; }
