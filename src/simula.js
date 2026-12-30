// Carreras que no ves, disputadas vuelta a vuelta: parrilla, salida, rebufos, adelantamientos que cuestan, fallos y último ataque según el carácter de cada uno. Sin dependencias gráficas.
const bell = r => r() + r() + r() + r() - 2;
export const VUELTAS = 6;
/**
 * Corre una carrera. `L`: [{p, lap: la vuelta que daría hoy sin nadie delante, T: su carácter, sale: de 0 a 1, xp: de 0 a 1}]; `r`: azar; `n`: vueltas; `mojado`: con agua se falla más.
 * Devuelve {orden: [{p, t: tiempo total, best: su mejor vuelta, de: puesto de salida}], fast}, del primero al último.
 */
export function corre(L, r, { n = VUELTAS, mojado = false } = {}) {
  const C = L.map(e => ({ ...e, lap: e.lap * (1 + bell(r) * .003) /* unos días se acierta con el coche y otros no */ })).map(e => ({ ...e, q: e.lap * (1 + bell(r) * .0022 + (r() < .05 * e.T.err ? .008 + r() * .012 : 0)), best: 1e9 })).sort((a, b) => a.q - b.q); C.forEach((c, i) => { c.de = i + 1; c.t = i * .28 - (c.sale - .5) * .9 + r() * .5; });
  C.sort((a, b) => a.t - b.t); for (let v = 1; v <= n; v++) {
    const fin = v === n; for (const c of C) { const T = c.T, falla = r() < .011 * T.err * (1.35 - c.xp * .8) * (mojado ? 1.6 : 1); c.v = c.lap * (1 + bell(r) * .0011 + (falla ? .012 + r() * .03 * (1 + (T.wild || 0)) : 0) - (fin ? (T.late2 || 0) * .0012 : 0)); }
    // de delante a atrás: quien coge a otro tiene que pasarle, y no siempre puede
    for (let i = 0; i < C.length; i++) { const c = C[i]; let t = c.t + c.v; for (let j = i - 1; j >= 0; j--) { const d = C[j]; if (t >= d.t1 + .12) break; const ventaja = (d.lap - c.lap) / d.lap * 100, puede = .34 + ventaja * .38 + (c.T.tow || .6) * .14 + (1 - (c.T.near || 1)) * .3 - (d.T.block || 0) * .16 + (fin ? (c.T.late2 || 0) * .1 : 0); if (r() < puede) { d.t1 += .1; continue; } t = d.t1 + .15 + r() * .25; break; } c.t1 = t; }
    for (const c of C) { c.best = Math.min(c.best, c.t1 - c.t); c.t = c.t1; } C.sort((a, b) => a.t - b.t);
  }
  return { orden: C.map(c => ({ p: c.p, t: c.t, best: c.best, de: c.de })), fast: C.reduce((a, b) => b.best < a.best ? b : a).p };
}
