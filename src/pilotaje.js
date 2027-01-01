// El oficio de los rivales de Élite. Llevan el mismo coche que tú, con la misma física: lo que les sobra es mano. Saben lo que aguanta su coche a cada velocidad, ven los charcos de su trazada, frenan antes de las curvas rápidas y no dentro, miran si van a caber a la salida y se ponen derechos antes de un salto.
import { arcadeCorner, brakeLimit, cornerLimit, floatOn, gripMap, ownProfile, puddlesOn } from '../engine/index.ts';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.81, TOP = 1; // TOP: las manos de quien lo usa todo: el mejor de Élite en uno de sus días
/** Cuánto de lo que da el coche usan en cada suelo. Medido con tools/medir-elite.mjs: por encima se salen. `lado` y `freno`: parte que usan; `pico`: metros en los que redondean una curva cortada; `suelta`: cuánto levantan el freno al girar; `rasante`: lo que cuentan con los cambios de rasante; `firme`: lo que se fían al mirar si caben; `mano`: lo que corrigen si se van de la trazada, [por metro, tope, por m/s]. */
const SUELO = {
  seco: { lado: 1, freno: 1, pico: 12, suelta: .5, rapida: .8, rasante: 1, firme: .96, mano: [.006, .014, 0] },
  mojado: { lado: 1.03, freno: .95, pico: 12, suelta: .5, rapida: .8, rasante: 1, firme: .96, mano: [.03, .06, .004], veloz: .1 },
  tierra: { lado: { FWD: 1.02, AWD: .9, RWD: .88 }, freno: .9, pico: 6, suelta: .5, rapida: .8, rasante: 2, firme: .86, mano: [.025, .05, .003] },
  arcade: { lado: 1.11, freno: 1, pico: 12, suelta: .15, rapida: 0, rasante: 1, firme: .96, mano: [.006, .014, 0] },
};
const at = (L, v) => { const x = Math.min(45.99, v / 2), i = Math.floor(x); return L[i] + (L[i + 1] - L[i]) * (x - i); };

/** Lo que aguanta su coche, en g, de 0 a 92 m/s cada dos: de lado y frenando. Se rehace al cambiar de gomas. */
function sabe(c) {
  const v = c.v, P = v.sim.params, A = v.arcade && v.sim.arcade.p.grip, S = c.ai.sabe; if (S && S.goma === P.front.tyre) return S; const cada = f => Array.from({ length: 47 }, (_, i) => f(i * 2));
  return c.ai.sabe = { goma: P.front.tyre, side: cada(s => A ? arcadeCorner(P, s) * A : cornerLimit(P, s) * (1 - .06 * clamp((s - 38) / 12, 0, 1))), stop: cada(s => brakeLimit(P, s) * (A || 1)) };
}
/** Cambios de rasante: cómo se dobla la pista de arriba abajo en cada muestra, y si viene uno que levanta el coche en los próximos 45 m. */
function rasantes(T) {
  if (T.cima) return; const { N, ds, grade } = T, m = Math.max(1, Math.round(6 / ds)), n = Math.round(45 / ds), C = Float64Array.from({ length: N }, (_, i) => (grade[(i + m) % N] - grade[(i - m + N) % N]) / (2 * m * ds)), Z = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (C[i] < -.006) for (let j = 0; j < n; j++) Z[(i - j + N) % N] = 1; T.brinca = Z; T.cima = C;
}

/** Ritmo en cada punto: por la trazada, por el centro y tirándose por dentro. `use`: parte de sus manos que le queda (cansancio, calor, niebla y agua); `late`: lo mismo para frenar. */
export function traza(c, T, W, use, late) {
  const v = c.v, ai = c.ai, P = v.sim.params, L = sabe(c), suelto = T.data.rally || W.wet > 0, Q = ai.suelo = v.arcade ? SUELO.arcade : T.data.rally || W.spec.snow ? SUELO.tierra : suelto ? SUELO.mojado : SUELO.seco;
  rasantes(T); ai.map = suelto ? gripMap(T, v.p, W, ai.map || undefined) : null; ai.charco = W.water > .05 ? { at: T.charcos ??= puddlesOn(T), water: W.water, tread: P.front.tyre.tread } : null;
  const q = use * ai.k / TOP * (Q.lado[P.drive] ?? Q.lado) * (T.data.rally && W.spec.snow ? .93 : 1) /* tierra nevada: cuesta más volver a la pista que llegar un poco más tarde */, b = late * use * ai.k / TOP * Q.freno * (v.arcade && suelto ? .95 : 1), side = L.side.map((x, i) => x * q * (1 - (Q.veloz || 0) * clamp((i * 2 - 30) / 14, 0, 1))), stop = L.stop.map(x => x * b), T0 = { N: T.N, ds: T.ds, grade: T.grade, racing: T };
  const por = (t, s, f, suelta) => ownProfile(t, s ? side.map(x => x * s) : side, stop.map(x => x * f), Q.pico, suelta, 75, Q.rasante, Q.rapida, ai.map || undefined, ai.charco || undefined);
  ai.prof = por(T, 0, 1, Q.suelta); ai.mid = por(T0, .97, .9, Q.suelta); ai.deep = por(T, 0, 1.02, Q.suelta * .5);
}
/** Lo que agarra de lado ahora mismo, en m/s²: a esa velocidad, con sus gomas y en ese suelo. */
export const agarra = (c, sp) => { const v = c.v, ai = c.ai; return v.arcade ? v.arcade.accel : G * at(sabe(c).side, sp) * v.tyreState * (ai.map ? ai.map[v.pr.i] : 1); };
/** ¿Cabe? Con la velocidad que lleva y lo que agarra (`F`), hasta dónde se va a abrir de aquí a la salida de la curva. Si no cabe, levanta lo justo; si sobra pista, no toca nada. */
export function cabe(c, T, sp, tv, F) {
  const v = c.v, ay = v.arcade ? v.arcade.lateral : v.ay || 0, C = T.cima, salto = T.brinca[v.pr.i], gira = Math.abs(ay) >= 3.5 * Math.min(1, F / 9); let sg = Math.sign(ay);
  if (!gira) { if (!salto) return tv; let q = 0; for (let m = 0; m < 60; m += 4) q += T.k[Math.floor((v.pr.s + m) / T.ds) % T.N]; sg = Math.sign(q) || 1; } // en el aire no se gira: mira hacia dónde tuerce la pista después
  const A = F * c.ai.suelo.firme, h = .08, Q = c.ai.charco, flota = Q ? 1 - floatOn(Q.water, sp, Q.tread) : 0; let u = -sg * v.pr.lat, w = -sg * c.side, s = v.pr.s, room = 99; const u0 = u; /* si ya va por el borde porque quiere, no levanta */
  for (let n = 0; n < 30 && (w > 0 || n < 2 || n < 16 && salto); n++) {
    const i = Math.floor(s / T.ds) % T.N, k = sg * T.k[i], r = Math.max(.3, 1 + k * u), pisa = C[i] < -.002 ? Math.max(0, 1 + sp * sp * C[i] / G) : 1;
    w += (sp * sp * k / r - (Q ? A * (1 - Q.at[i] * flota) : A) * pisa) * h; if (w < 0 && !gira) w = 0; u += w * h; s += sp * h / r; if (n || gira) room = Math.min(room, Math.max(T.w[i] - .95, Math.min(T.w[i] - .5, u0 + .2)) - u);
  }
  return Math.min(tv, sp + room * .8);
}
/** Antes de un salto se pone derecho: en el aire el coche sigue hacia donde iba. Devuelve el sitio al que apuntar. */
export const derecho = (c, T, sp) => { const ai = c.ai, d = ai.off - c.v.pr.lat; return T.brinca[c.v.pr.i] && sp > 15 && Math.abs(d) > 2.2 ? c.v.pr.lat + Math.sign(d) * 2.2 : ai.off; };
/** Fuera de la trazada la curva es más cerrada, y por dentro más aún. Quien entra por ahí la hace así entera: no recupera el ritmo de la trazada aunque la cruce a media curva. `lo`: metros que lo separan de ella. */
export function porFuera(c, T, lo, i, tv) {
  if (T.data.rally) return tv; /* los caminos son estrechos: por dentro o por fuera es casi la misma curva */ const ai = c.ai, k = T.k[i], now = Math.max(0, Math.min(1, (lo - .8) / 3)), f = ai.cerrada = Math.abs(k) > .004 && k * (ai.giro || 0) >= 0 ? Math.max(now, ai.cerrada || 0) : now; ai.giro = k; if (!f) return tv;
  return Math.min(tv, tv + (ai.mid[i] * Math.sqrt(Math.max(.8, 1 - Math.max(0, Math.sign(k) * ai.off) * Math.abs(k))) - ai.prof[i]) * f);
}
/** Lo que corrige el volante si el coche no va por donde debe. */
export function corrige(c, T, line, sp) {
  const v = c.v, [m, tope, de] = c.ai.suelo.mano, i = v.pr.i % T.N, n = Math.round(6 / T.ds), O = T.racing.off, va = (O[(i + n) % T.N] - O[(i - n + T.N) % T.N]) / (2 * n * T.ds) * sp;
  return clamp((O[Math.floor(v.pr.s / T.ds) % T.N] + c.ai.off - line - v.pr.lat) * m + (va - c.side) * de, -tope, tope);
}
