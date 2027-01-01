// Lo que se puede esperar de la temporada: dónde es normal que acabes con tu coche y el dinero que entrará y saldrá hasta fin de año. Son cuentas con lo que ya se sabe, sin azar. Sin dependencias gráficas.
import * as M from './mundo.js'; import * as C0 from './carrera.js'; import * as ESC from './escuderias.js'; import * as SPON from './patrocinio.js'; import { payroll } from './personal.js'; import { now as sede } from './sede.js'; import { tickets } from './legado.js'; import { YEAR, dateOf } from './calendario.js';
const redondo = (v, n) => Math.max(1, Math.min(n, Math.round(v)));
/** Puntos de un torneo acabando siempre en ese puesto. */
const puntosDe = (k, pos, lv) => 3 * M.pointsFor(k, pos, lv) + M.extraFor(k, pos, lv);
/** La temporada según tu coche: {ev, lv, n, coche, forma, pos, pts, llevas, final, sitio, de, mejor, peor}, o null sin coche. `sitio`: el puesto de la general al acabar; `mejor` y `peor`, si te va algo mejor o algo peor. */
export function coche(C) {
  const q = ESC.probable(C); if (!q) return null; const k = C.cat, a = ESC.inicio(C0.absOf(C)), quedan = ESC.quedan(C), llevas = C.pts.reduce((s, r) => r[0] >= a && r[2] === k ? s + r[1] : s, 0), R = C0.standing(C, k), otros = R.filter(e => e.p.i).map(e => e.pts), sitio = p => 1 + otros.filter(v => v > llevas + quedan * puntosDe(k, redondo(p, q.n), q.lv)).length, pos = redondo(q.pos, q.n), pts = puntosDe(k, pos, q.lv);
  return { ...q, pos, pts, llevas, quedan, final: llevas + quedan * pts, sitio: sitio(q.pos), mejor: sitio(q.pos - 2), peor: sitio(q.pos + 2), de: R.length };
}
/** El dinero hasta fin de año: {hay, entra, sale: [[k, nombre, cantidad, nota]], premios, fin, todo}. `fin`: con lo que acabarías como va; `todo`: cumpliendo además los objetivos que faltan. `level`: la dificultad. */
export function dinero(C, level = 'normal') {
  const abs = C0.absOf(C), fin = ESC.inicio(abs) + YEAR, c = ESC.mio(C), q = coche(C); let meses = 0, cobros = 0; for (let w = abs; w < fin; w++) { if (dateOf(w).m !== dateOf(w + 1).m) meses++; if (w > abs && dateOf(w).i === 0) cobros++; }
  const entra = [], sale = [], premios = [], mete = (L, k, n, v, nota = '') => { if (v) L.push([k, n, Math.round(v), nota]); }, mes = n => n === 1 ? '1 mes' : `${n} meses`, M3 = ESC.metas(C);
  if (c) { mete(entra, 'sueldo', 'Sueldo de la escudería', ESC.sueldo(C) * meses, mes(meses)); mete(entra, 'reparto', 'Tu parte de los beneficios', ESC.miParte(C), 'como va'); }
  mete(entra, 'marcas', 'Patrocinadores', C.deals.reduce((s, d) => s + SPON.wageOf(d, C) * Math.min(d.weeks, fin - abs), 0), 'sin contar renovaciones');
  if (q) { mete(entra, 'torneos', 'Premios de los torneos', q.quedan * (3 * C0.premioGp('race', q.pos, level, C.cat, q.lv) + C0.premioGp('final', q.pos, level, C.cat, q.lv)), `${q.quedan === 1 ? 'queda 1' : `quedan ${q.quedan}`}, acabando ${q.pos}.º`); mete(entra, 'general', 'Premio de la general', M.premioGeneral(C.cat, q.sitio), `acabando ${q.sitio}.º`); }
  mete(entra, 'museo', 'Entradas del museo', tickets(C) * cobros, mes(cobros)); mete(sale, 'gente', 'Sueldos de tu equipo', payroll(C) * cobros, mes(cobros)); mete(sale, 'sede', 'Mantener la sede', sede(C).keep * cobros, mes(cobros)); if (C.club?.leg?.jefe) mete(sale, 'piloto', 'Sueldo de tu piloto', (C.club.sueldo || 0) * cobros, mes(cobros));
  const ok = M3.filter(e => e.ok).length; if (M3.length) premios.push(['escuderia', `Objetivos de ${ESC.mia(C).co}`, M3.reduce((s, e) => s + (e.ok ? e.v : 0), 0), M3.reduce((s, e) => s + e.v, 0), `${ok} de ${M3.length} cumplidos ahora`]);
  const D = C.deals.filter(d => d.goal && d.bonus && d.weeks <= fin - abs), va = D.filter(d => SPON.progress(C, d)?.ok && !d.owe); if (D.length) premios.push(['marcas', 'Objetivos de tus patrocinadores', va.reduce((s, d) => s + d.bonus, 0), D.reduce((s, d) => s + d.bonus, 0), `${va.length} de ${D.length} cumplidos ahora`]);
  const suma = L => L.reduce((s, e) => s + e[2], 0), base = C.money + suma(entra) - suma(sale); return { hay: C.money, entra, sale, premios, meses, fin: base + suma(premios), todo: base + premios.reduce((s, e) => s + e[3], 0) };
}
