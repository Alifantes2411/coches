// Archivo del mundo de los pilotos: quién gana cada torneo, qué récords caen y cómo acaba cada uno la temporada. Se guarda con la partida, en listas cortas. Sin dependencias gráficas.
// h = { n: {piloto: [nombre, bandera]}, g: torneos [semana, categoría, piloto, puntos, nivel, coche], r: récords [semana, circuito, categoría, piloto, coche, tiempo], p: {piloto: [[año, categoría, puesto, puntos], …]} }. El piloto 0 eres tú.
import { YEAR } from './calendario.js';
const KEEP = 24, CLS = ['P', 'T', 'X'], num = Number.isFinite, safe = s => String(s).replace(/[<>&"]/g, '').slice(0, 40);
export const newBook = () => ({ n: {}, g: [], r: [], p: {} });
export const yearOf = abs => Math.floor(abs / YEAR);
const sign = (h, p) => { h.n[p.i] = [`${p.f} ${p.l}`, p.n]; return p.i; };
/** Un torneo ganado: el del nivel 1 y, si has ganado el de otro nivel, también, con su número. Si ya estaba apuntado, manda el último. */
const lvOf = q => q[4] || 1; export function logWin(h, abs, cls, p, pts, lv = 1) { h.g = h.g.filter(q => q[0] !== abs || q[1] !== cls || lvOf(q) !== lv); h.g.push([abs, cls, sign(h, p), pts, ...(lv > 1 || p.m ? [lv] : []), ...(p.m ? [p.m] : [])]); }
/** Un récord batido. Si el mismo piloto lo mejora la misma semana, se queda la última marca. */
export function logRecord(h, abs, track, cls, p, t) { const k = h.r.findIndex(q => q[0] === abs && q[1] === track && q[2] === cls && q[3] === p.i); if (k >= 0) h.r.splice(k, 1); h.r.push([abs, track, cls, sign(h, p), p.m, +t.toFixed(3)]); }
/** Cierre del año: puesto y puntos de cada piloto en su categoría. `T`: [{p, pts, pos}]. */
export function logSeason(h, abs, cls, T) {
  const y = yearOf(abs); for (const q of T) { if (!q.pts) continue; const L = h.p[sign(h, q.p)] ||= [], k = L.findIndex(e => e[0] === y && e[1] === cls); if (k >= 0) L.splice(k, 1); L.push([y, cls, q.pos, q.pts]); }
}
/** Olvida lo muy antiguo y a los retirados que nunca destacaron, para que el guardado no crezca sin fin. `live`: los que siguen corriendo. */
export function trim(h, abs, live) {
  const y0 = yearOf(abs) - KEEP; h.g = h.g.filter(q => yearOf(q[0]) >= y0); h.r = h.r.filter(q => yearOf(q[0]) >= y0); for (const i in h.p) { h.p[i] = h.p[i].filter(q => q[0] >= y0); if (!h.p[i].length || i !== '0' && !live.has(+i) && !h.p[i].some(q => q[2] <= 5)) delete h.p[i]; }
  const used = new Set([...h.g.map(q => q[2]), ...h.r.map(q => q[3]), ...Object.keys(h.p).map(Number)]); for (const i in h.n) if (!used.has(+i)) delete h.n[i];
}
export function cleanBook(raw, tracks, cars, nations) {
  const h = newBook(); if (!raw || typeof raw !== 'object') return h; for (const i in raw.n || {}) { const q = raw.n[i]; if (num(+i) && Array.isArray(q) && typeof q[0] === 'string' && nations.includes(q[1])) h.n[i] = [safe(q[0]), q[1]]; }
  const L = v => Array.isArray(v) ? v.filter(Array.isArray) : []; h.g = L(raw.g).filter(q => num(q[0]) && CLS.includes(q[1]) && h.n[q[2]] && num(q[3])).map(q => num(q[4]) && cars[q[5]] ? q.slice(0, 6) : q[4] > 1 && num(q[4]) ? q.slice(0, 5) : q.slice(0, 4)).slice(-3000); h.r = L(raw.r).filter(q => num(q[0]) && tracks[q[1]] && CLS.includes(q[2]) && h.n[q[3]] && cars[q[4]] && num(q[5])).slice(-4000);
  for (const i in raw.p || {}) if (h.n[i]) { const K = L(raw.p[i]).filter(q => num(q[0]) && CLS.includes(q[1]) && num(q[2]) && num(q[3])); if (K.length) h.p[i] = K; } return h;
}
// ---------- consultas ----------
const who = (h, i) => ({ i, name: h.n[i]?.[0] || 'Sin nombre', nat: h.n[i]?.[1] || 'es', me: i === 0 });
/** Años con algo apuntado, del más nuevo al más viejo. */
export const years = h => [...new Set([...h.g.map(q => yearOf(q[0])), ...h.r.map(q => yearOf(q[0]))])].sort((a, b) => b - a);
/** Torneos de un año en una categoría, por fecha. */
export const winners = (h, y, cls) => h.g.filter(q => yearOf(q[0]) === y && q[1] === cls && lvOf(q) === 1).sort((a, b) => a[0] - b[0]).map(([abs, , i, pts]) => ({ abs, pts, ...who(h, i) }));
/** Quién ha ganado más ese año: [{…, n}]. */
export function tally(L) { const T = new Map(); for (const q of L) { const e = T.get(q.i) || { ...q, n: 0 }; e.n++; T.set(q.i, e); } return [...T.values()].sort((a, b) => b.n - a.n); }
/** Récords que cayeron un año en una categoría, del último al primero, con el tiempo que mejoraron si se sabe. */
export function records(h, y, cls) { const last = {}, out = []; for (const [abs, track, c, i, m, t] of [...h.r].sort((a, b) => a[0] - b[0])) { if (c !== cls) continue; const was = last[track]; last[track] = t; if (yearOf(abs) === y) out.push({ abs, track, m, t, was, ...who(h, i) }); } return out.reverse(); }
/** Todas las marcas de un circuito en una categoría, por fecha. */
export const story = (h, track, cls) => h.r.filter(q => q[1] === track && q[2] === cls).sort((a, b) => a[0] - b[0]).map(([abs, , , i, m, t]) => ({ abs, m, t, ...who(h, i) }));
/** Clasificación final de un año. */
export function podium(h, y, cls, n = 10) { const out = []; for (const i in h.p) for (const q of h.p[i]) if (q[0] === y && q[1] === cls) out.push({ pos: q[2], pts: q[3], ...who(h, +i) }); return out.sort((a, b) => a.pos - b.pos).slice(0, n); }
/** Años de un piloto: [{y, cls, pos, pts, wins, recs}]. */
export const career = (h, i) => (h.p[i] || []).map(([y, cls, pos, pts]) => ({ y, cls, pos, pts, wins: h.g.filter(q => q[2] === i && yearOf(q[0]) === y).length, recs: h.r.filter(q => q[3] === i && yearOf(q[0]) === y).length })).sort((a, b) => a.y - b.y);
export const seasons = h => [...new Set(Object.values(h.p).flat().map(q => q[0]))].sort((a, b) => a - b);
/** Los que mejor han quedado en una categoría contando todos los años: para comparar trayectorias. */
export function stars(h, cls, n = 5) { const S = []; for (const i in h.p) { const L = h.p[i].filter(q => q[1] === cls); if (L.length) S.push([+i, L.reduce((s, q) => s + 1 / q[2] + .02, 0)]); } return S.sort((a, b) => b[1] - a[1]).slice(0, n).map(q => q[0]); }
export const personIn = who;
/** Los que más torneos del nivel 1 han ganado en una categoría en toda la historia: [{…, n, last: último año}]. */
export function champions(h, cls, n = 10) { const T = new Map(); for (const q of h.g) if (q[1] === cls && lvOf(q) === 1) { const e = T.get(q[2]) || { ...who(h, q[2]), n: 0, last: 0 }; e.n++; e.last = Math.max(e.last, yearOf(q[0])); T.set(q[2], e); } return [...T.values()].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, n); }
/** Con qué se gana en una categoría: [{k, n: torneos ganados, r: récords batidos}]. `of`: coche → coche o marca. Las victorias de partidas antiguas no guardaban el coche. */
export function machines(h, cls, of, n = 6) { const T = new Map(), add = (m, k) => { const id = of(m), e = T.get(id) || { k: id, n: 0, r: 0 }; e[k]++; T.set(id, e); }; for (const q of h.g) if (q[1] === cls && lvOf(q) === 1 && q[5]) add(q[5], 'n'); for (const q of h.r) if (q[2] === cls) add(q[4], 'r'); return [...T.values()].sort((a, b) => b.n - a.n || b.r - a.r).slice(0, n); }
