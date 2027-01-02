// Las escuderías del modo carrera: cinco pilotos cada una, su campeonato, sus patrocinadores y sus cuentas, el mercado de fichajes de fin de año y tu contrato con una de ellas. El coche siempre es tuyo. Sin dependencias gráficas.
import * as M from './mundo.js'; import * as C0 from './carrera.js'; import * as MAIL from './correo.js'; import * as FAMA from './fama.js'; import { ser } from './ambicion.js'; import { YEAR, dateOf, eventAt } from './calendario.js'; import { NATIONS, firstNames, lastNames } from './drivers.js'; import { worth } from './personal.js'; import { BRANDS, NAMES, SPOTS, ZONES, freeSpot, plays } from './patros.js'; import { CAMPOS, EMBLEMAS, FORMAS, PALETAS, clave, colores, escudo, inventa } from './escudos.js'; import { sheetOf } from './parts.js';
export { clave, colores, escudo }; export const azar = (a, b) => hash(a, b);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, r5 = v => Math.max(0, Math.round(v / 5) * 5), r10 = v => Math.max(0, Math.round(v / 10) * 10), many = (n, a, b) => `${n} ${n === 1 ? a : b}`, eur = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';

// ---------- números que mandan en el equilibrio (tools/dinero.mjs y tools/escuderias.mjs) ----------
/** Escuderías por categoría y pilotos en cada una. */
export const CUANTAS = { P: 20, T: 18, X: 18 }, PLAZAS = 5;
/** Sueldo de referencia al mes. En Amateur es casi simbólico. */
const SUELDO = { P: 90, T: 270, X: 650 };
/** Lo que gana la primera escudería del campeonato, y cuánto le toca a cada puesto. */
export const PREMIO = { P: 6000, T: 20000, X: 48000 }, curva = (i, n) => .12 + .88 * (1 - i / Math.max(1, n - 1)) ** 2.2;
/** De los beneficios del año, lo que se reparte entre los cinco: una parte igual para todos y el resto, según los puntos. */
export const REPARTO = .6, IGUAL = .4;
/** Escuderías que siempre buscan a alguien, por categoría. */
const HUECOS = { P: 4, T: 3, X: 3 };
/** Cómo se reparten los pilotos. `paso`: lo que tarda una escudería en volver a elegir, en vueltas a la lista: con 1 van por turnos y todas acaban parecidas; con menos, las grandes se llevan a los mejores. `suerte`: lo que puede adelantarse o retrasarse una llamada. En Élite hay más suerte: allí nadie asciende, y sin ella ganaban siempre las mismas. */
export const ELIGE = { P: { paso: .2, suerte: .2 }, T: { paso: .2, suerte: .2 }, X: { paso: .45, suerte: .35 } };
/** Figuras de Élite que se rifan cada invierno, lo que les cuesta quedarse donde están al acabar contrato y lo que tarda en salir quien tiene contrato: otra escudería paga su cláusula. */
const FIGURAS = 6, SEGUIR = [.35, .1], CLAUSULA = [.35, .7]; // en una escudería cualquiera y en la que acaba de ganar, que es a la que llaman todas
/** A quien le queda pequeña su escudería por más de `GRANDE`, otra mayor lo llama con esta probabilidad. */
const GRANDE = .3, SALTA = .6;
/** Lo que falta de temporada para que un contrato que acaba se pueda cambiar por otro para el año siguiente. */
export const VENTANA = 40;
/** La clave del vinilo de la escudería en «Pegatinas y vinilo», el dibujo si el tuyo es liso, y lo que sube el sueldo por llevarlo. */
export const VINILO = '@', DIBUJO = 'triple', PLUS = 1.1;

// ---------- quién es quién ----------
export const inicio = abs => abs - abs % YEAR, teams = (W, k) => (W.esc?.T || []).filter(t => !k || t.k === k), teamOf = (W, id) => W.esc?.T.find(t => t.i === id) || null;
/** Tu contrato, o null; y tu escudería. */
export const mio = C => C.esc?.c || null, mia = C => mio(C) && teamOf(C.world, mio(C).t);
/** La escudería de un piloto (0: tú). */
export const deQuien = (C, i) => i ? (p => p?.y ? teamOf(C.world, p.y[0]) : null)(C.world.ps.find(p => p.i === i)) : mia(C);
export const equipoDe = (C, p) => p.i ? p.y ? teamOf(C.world, p.y[0]) : null : mia(C);
const quien = (W, i) => W.ps.find(p => p.i === i), yo = m => !m[0], nombre = (C, i) => i ? (p => p ? M.nameOf(p) : 'Un piloto')(quien(C.world, i)) : `${C.pilot.first} ${C.pilot.last}`;
/** Los que están sin escudería en una categoría. */
export const libres = (W, k) => W.ps.filter(p => p.k === k && !p.y);
/** Pone en la ficha de cada piloto su escudería, sus dos marcas y su logotipo, para que el coche lo lleve pintado: [escudería, marca, marca, logotipo]. */
export function sincroniza(W) { const Y = new Map(); for (const t of W.esc.T) for (const m of t.m) if (m[0]) Y.set(m[0], [t.i, ...t.ad.map(a => NAMES.indexOf(a[0])), clave(t.l)]); for (const p of W.ps) if (Y.has(p.i)) p.y = Y.get(p.i); else delete p.y; return W; }

// ---------- lo que vale un piloto ----------
const pct = (L, v) => L.length < 2 ? .5 : L.filter(q => q < v).length / (L.length - 1), ESCALA = { P: [0, 34], T: [22, 70], X: [42, 100] };
/** Lo que vale cada piloto de una categoría para una escudería, de 0 a 1: su coche, sus resultados y su nombre. La misma cuenta para ti (0) y para los rivales. */
export function valores(C, k, abs = C0.absOf(C)) {
  const W = C.world, R = M.ranking(W, abs, C0.meIn(C), k), n = R.length, prs = R.filter(q => q.p.i).map(q => M.carOf(q.p).pr).sort((a, b) => a - b), fas = R.filter(q => q.p.i).map(q => q.p.fa || 0), out = new Map();
  for (const q of R) { const mi = !q.p.i, pr = mi ? C.model ? sheetOf(C.model, C.builds[C.model]).pr : 0 : M.carOf(q.p).pr, car = Math.min(1, pct(prs, pr)), res = q.pts ? 1 - (q.pos - 1) / Math.max(1, n - 1) : .08, [a, b] = ESCALA[k], fam = mi ? clamp((worth(C).v - a) / (b - a)) : Math.min(1, pct(fas, q.p.fa || 0)); out.set(q.p.i, { v: .3 * car + .44 * res + .26 * fam, car, res, fam, pts: q.pts, pos: q.pos }); } return out;
}
/** Por quién se pelean las escuderías: sobre todo por sus manos y, después, por lo que ha hecho hasta ahora. De 0 a 1, de cada rival de una categoría. */
export function nivel(C, k, V) { const L = C.world.ps.filter(p => p.k === k), S = L.map(p => p.s); return new Map(L.map(p => [p.i, .62 * Math.min(1, pct(S, p.s)) + .38 * (V.get(p.i)?.res || 0)])); }
/** Lo grande que es una escudería entre las de su categoría, de 0 a 1, y lo que le pide a un piloto. */
export const talla = (W, t) => { const L = teams(W, t.k); return L.filter(q => q.fa < t.fa).length / Math.max(1, L.length - 1); }, exige = (W, t) => .16 + .6 * talla(W, t);
const paga = (k, q, v, x = 1) => r5(SUELDO[k] * (.5 + 1.1 * q) * (.6 + .8 * v) * x);

// ---------- los puntos ----------
/** Lo que ha sumado un miembro para su escudería esta temporada: [piloto, desde, última temporada, sueldo, puntos apuntados]. */
export function puntosDe(C, t, m, abs = C0.absOf(C)) { const r = m[0] ? quien(C.world, m[0])?.r : C.pts, a = Math.max(m[1], inicio(abs)); return r ? r.reduce((n, q) => q[0] >= a && q[0] <= abs && q[2] === t.k ? n + q[1] : n, 0) : m[4]; }
/** La clasificación de escuderías de una categoría: [{t, pos, pts, L: [{i, pts}] de más a menos}]. */
export function tabla(C, k = C.cat, abs = C0.absOf(C)) {
  return teams(C.world, k).map(t => { const L = t.m.map(m => ({ i: m[0], m, pts: puntosDe(C, t, m, abs) })).sort((a, b) => b.pts - a.pts || (b.i === 0) - (a.i === 0) || a.i - b.i); return { t, L, pts: t.x + L.reduce((n, q) => n + q.pts, 0) }; }).sort((a, b) => b.pts - a.pts || b.t.fa - a.t.fa || a.t.i - b.t.i).map((q, i) => ({ ...q, pos: i + 1 }));
}
export const puesto = (C, t, abs) => tabla(C, t.k, abs).find(q => q.t === t);
/** Tu puesto entre los cinco. */
export const interno = (C, abs) => { const t = mia(C); return t ? puesto(C, t, abs).L.findIndex(q => !q.i) + 1 : 0; };

// ---------- las cuentas ----------
/** Lo que paga al mes cada marca y lo que se gasta en viajes, taller y gente. */
const anuncio = (k, q) => SUELDO[k] * 3 * (.5 + 1.1 * q), gasto = (k, q) => SUELDO[k] * (.8 + .6 * q);
const cierraMes = abs => dateOf(abs).m !== dateOf(abs + 1).m;
/** Las cuentas del año de una escudería: {ads, pre, sal, gas, ben, bote}. Con `pos`, las de verdad, para cerrar el año; sin él, lo que saldría si acabase en el puesto que lleva, contando los meses que faltan. */
export function cuentas(C, t, pos) { let [ads, , sal, gas] = t.g; if (!pos) { pos = puesto(C, t).pos; const q = talla(C.world, t), abs = C0.absOf(C); let n = 0; for (let w = abs; w < inicio(abs) + YEAR; w++) if (cierraMes(w)) n++; ads += n * Math.round(anuncio(t.k, q) * 2); gas += n * Math.round(gasto(t.k, q)); sal += n * t.m.reduce((s, m) => s + (m[0] ? m[3] : sueldo(C)), 0); } const pre = Math.round(PREMIO[t.k] * curva(pos - 1, teams(C.world, t.k).length)), ben = ads + pre - sal - gas; return { ads, pre, sal, gas, ben, bote: Math.max(0, Math.round(ben * REPARTO)) }; }
/** La parte de un piloto: una porción igual para todos, por el tiempo que ha estado, y otra por los puntos que ha puesto. */
const porcion = (bote, pts, sum, sem) => bote * (IGUAL / PLAZAS * clamp(sem / YEAR) + (1 - IGUAL) * (sum ? pts / sum : 0));
export function miParte(C, abs = C0.absOf(C)) { const c = mio(C), t = mia(C); if (!c) return 0; const q = puesto(C, t, abs), m = t.m.find(yo); return r5(porcion(cuentas(C, t).bote, q.L.find(e => !e.i).pts, q.pts, abs + 1 - Math.max(m[1], inicio(abs))) * c.part); }
/** Lo que te pagan al mes, con el extra por llevar sus colores. */
export const sueldo = (C, c = mio(C)) => c ? r5(c.pay * (c.v && !C.livery ? PLUS : 1)) : 0;

// ---------- objetivos ----------
/** Tus torneos con la escudería esta temporada, y en cuántos has acabado entre los `n` primeros. */
const mios = (C, a = C0.absOf(C)) => { const t = mia(C), d = Math.max(t.m.find(yo)[1], inicio(a)); return C.pts.filter(q => q[0] >= d && q[0] <= a && q[2] === t.k); }, entre = (C, a, n) => mios(C, a).filter(q => q[3] <= n).length;
/** Lo que puede pedir una escudería. `text(n)`: cómo se dice; `corto(n)`: en la mesa; `va(v)`: cómo lo llevas; `down`: cuanto menos, mejor. */
export const METAS = {
  puntos: { text: n => `Sumar ${many(n, 'punto', 'puntos')} para la escudería`, corto: n => many(n, 'punto', 'puntos'), va: (v, n) => `Llevas ${v} de ${n}`, now: (C, a) => { const t = mia(C); return puntosDe(C, t, t.m.find(yo), a); } },
  clas: { down: true, text: n => `Acabar entre los ${n} primeros de la general`, corto: n => `${n}.º en la general`, va: v => `Vas ${v}.º`, now: (C, a = C0.absOf(C)) => { const k = mia(C).k, fin = a % YEAR === YEAR - 1, mis = M.sumOf(C.pts, a, k); return 1 + C.world.ps.filter(p => (fin || p.k === k) && M.sumOf(p.r, a, k) > mis).length; } /* la última semana, también cuentan los que acaban de subir o bajar */ },
  interno: { down: true, text: n => n === 1 ? 'Ser quien más puntos aporte de los cinco' : `Estar entre los ${n} que más puntos aportan`, corto: n => `${n}.º de los cinco`, va: v => `Vas ${v}.º de los cinco`, now: (C, a) => { const t = mia(C); return puntosDe(C, t, t.m.find(yo), a) ? interno(C, a) : PLAZAS; } /* sin puntos no se aporta nada */ },
  equipo: { down: true, text: n => n === 1 ? 'Ganar el campeonato de escuderías' : `Que la escudería acabe entre las ${n} primeras`, corto: n => `la escudería, ${n}.ª`, va: v => `Vais ${v}.ª`, now: (C, a) => puesto(C, mia(C), a).pos },
  podio: { text: n => `Acabar ${many(n, 'torneo', 'torneos')} en el podio`, corto: n => many(n, 'podio', 'podios'), va: (v, n) => `Llevas ${v} de ${n}`, now: (C, a) => entre(C, a, 3) },
  mitad: { text: n => `Acabar ${many(n, 'torneo', 'torneos')} entre los seis primeros`, corto: n => `${n} entre los seis primeros`, va: (v, n) => `Llevas ${v} de ${n}`, now: (C, a) => entre(C, a, 6) },
  todos: { text: n => `Correr ${many(n, 'torneo', 'torneos')} oficiales`.replace('torneo oficiales', 'torneo oficial'), corto: n => `correr ${many(n, 'torneo', 'torneos')}`, va: (v, n) => `Llevas ${v} de ${n}`, now: (C, a) => mios(C, a).length },
};
/** Cada escudería pide tres cosas distintas: una de tu clasificación, una del equipo y una de los torneos. */
export const CLASES = [['puntos', 'clas'], ['interno', 'equipo'], ['podio', 'mitad', 'todos']];
/** Las tres claves, una de cada clase. `g`: las que ya se saben, también la única de un contrato de antes; el resto salen de `s`. */
export const trio = (g, s = 0) => { const L = [g].flat(); return CLASES.map((K, j) => K.find(k => L.includes(k)) || K[Math.floor(hash(s, 41 + j) * K.length)]); };
/** Torneos que quedan esta temporada, sin contar el que ya has corrido. */
export function quedan(C) { let n = 0; const abs = C0.absOf(C); for (let w = abs + (C.ran.includes('gp') ? 1 : 0); w < inicio(abs) + YEAR; w++) if (eventAt(w % YEAR) >= 0) n++; return n; }
/** Cuánto pide cada objetivo. `lv`: -1, más fácil; 0, normal; 1, más difícil. `R`: torneos que quedan. Sin coche ni resultados, lo que se espera de quien empieza. */
export function metaPara(C, t, k, lv = 0, R = quedan(C)) {
  const V = valores(C, t.k), yoV = { ...(V.get(0) || { v: .3, pos: 99 }) }, L = C.pts.filter(q => q[2] === t.k).slice(-6), n = teams(C.world, t.k).length, tb = [...teams(C.world, t.k)].sort((a, b) => b.fa - a.fa).indexOf(t) + 1, total = M.ranking(C.world, C0.absOf(C), C0.meIn(C), t.k).length, dentro = mio(C)?.t === t.i, ya = dentro ? METAS[k].now(C) : 0, p = L.length ? L.reduce((s, q) => s + q[3], 0) / L.length : 7, cabe = Math.max(1, R), de = (x, f, top = 1) => ya + clamp(Math.round(R * Math.min(top, x * f[lv + 1])), 1, cabe); if (!L.length) yoV.v = Math.max(yoV.v, NUEVO);
  return { puntos: () => { const avg = L.length > 1 ? L.reduce((s, q) => s + q[1], 0) / L.length : 6 + yoV.v * 18 * ({ P: 1, T: 1.4, X: 1.8 })[t.k]; return Math.max(3, Math.round(ya + Math.max(1, R - 1) * avg * [.75, 1, 1.2][lv + 1])); }, interno: () => clamp(1 + t.m.filter(m => m[0] && (V.get(m[0])?.v || 0) > yoV.v).length - lv, 1, 4), clas: () => clamp(Math.round((yoV.pts ? yoV.pos : total * (1 - yoV.v)) * [.95, .78, .62][lv + 1]), 1, total - 5), equipo: () => clamp(tb + [1, -1, -3][lv + 1], 1, n - 1),
    podio: () => de(clamp((8 - p) / 9, .07, .8), [1.2, 1.6, 2], [.55, .65, .75][lv + 1]), mitad: () => de(clamp((11.5 - p) / 10, .2, .9), [1, 1.25, 1.45], [.7, .8, .85][lv + 1]), todos: () => de(1, [.75, .9, 1]) }[k]();
}
const NUEVO = .45; // lo que se le supone a quien aún no ha corrido nada
/** Cómo van tus objetivos del año: [{k, n, now, ok, part, text, va, v}], con lo que paga cada uno. Vacía si este año no hay. */
export function metas(C, abs) { const c = mio(C); return (c?.g || []).map(({ k, n }) => { const G = METAS[k], now = G.now(C, abs), ok = G.down ? now <= n : now >= n; return { k, n, now, ok, part: G.down ? clamp(n / Math.max(1, now)) : clamp(now / n), text: G.text(n), va: G.va(now, n), v: prima(c) }; }); }
/** La prima se paga a partes iguales: cada objetivo cumplido cobra la suya. */
export const prima = c => r5(c.bonus / (c.g?.length || 3));
/** Lo que te falta en lo que queda de año para un objetivo, en una frase. */
export function falta(C, q, R = quedan(C)) { const d = q.n - q.now; return q.ok ? METAS[q.k].down ? 'Aguanta ahí hasta el final' : 'Conseguido' : METAS[q.k].down ? `${q.k === 'equipo' ? 'Os' : 'Te'} ${d === -1 ? 'falta' : 'faltan'} ${many(-d, 'puesto', 'puestos')}` : !R ? 'Ya no queda tiempo' : q.k === 'puntos' ? `Faltan ${d}: ${many(Math.ceil(d / R), 'punto', 'puntos')} por torneo` : d > R ? 'Ya no se puede: quedan pocos torneos' : `${d === 1 ? 'Falta' : 'Faltan'} ${d} y quedan ${many(R, 'torneo', 'torneos')}`; }

// ---------- lo que esperan de ti en cada torneo ----------
/** Dónde es normal que acabes el próximo torneo: por tu coche, entre los que corren contigo, y por cómo te ha ido en los tres últimos. {ev, lv, n: cuántos corren, coche, forma, pos}, o null sin coche. */
export function probable(C) {
  if (!C.model || !C.world) return null; const ev = C0.nextEvent(C), q = C0.levelNow(C, ev.abs), n = q.list.length, mi = sheetOf(C.model, C.builds[C.model]).pr, coche = 1 + q.list.filter(p => p && M.rigOf(p, C.level || C.world.lv || 'normal').pr > mi).length, F = C.pts.filter(r => r[2] === C.cat && r[0] < ev.abs).slice(-3), forma = F.length ? F.reduce((s, r) => s + r[3], 0) / F.length : 0; return { ev, lv: q.lv, n, coche, forma, pos: clamp(forma ? .45 * coche + .55 * forma : .5 * coche + .3 * n, 1, n) };
}
/** El puesto que te pide tu escudería en cada torneo oficial, y en cada una de sus carreras: {abs, n, hecho: tu puesto si ya has corrido}. Una grande pide más que una modesta. Al apuntarte se queda fijo. */
export function espera(C) { const c = mio(C), t = mia(C), abs = C0.absOf(C); if (!c || t.k !== C.cat) return null; if (c.esp?.[0] === abs) return { abs, n: c.esp[1], hecho: C.pts.find(q => q[0] === abs)?.[3] || 0 }; const q = probable(C); return q && { abs: q.ev.abs, n: clamp(Math.round(q.pos * [1.25, 1.1, .95][c.lv + 1] * (1.1 - .2 * talla(C.world, t))), 1, Math.max(1, Math.round(q.n * .75))), hecho: 0 }; }
/** Te apuntas al torneo de esta semana: lo que esperan ya no cambia. */
export function apunta(C) { const q = espera(C); if (q && q.abs === C0.absOf(C)) mio(C).esp = [q.abs, q.n]; }

// ---------- ¿te quieren? ----------
/** Lo que piensa una escudería de ti: {ok, v: cuánto le sobra o le falta, L: [{good, text}], sitio: 'libre' | 'quita' | 'lleno', por: a quién echaría}. */
export function interes(C, t) {
  const W = C.world, abs = C0.absOf(C), V = valores(C, t.k), me = V.get(0), L = [], E = C.esc; if (!me) return { ok: false, v: -1, L: [{ good: false, text: 'Corres en otra categoría' }], sitio: 'lleno' };
  const pon = (good, text) => L.push({ good, text }), cat = M.catOf(t.k).name; let v = me.v - exige(W, t);
  pon(me.car > .6 ? true : me.car < .3 ? false : null, !C.model ? 'No tienes coche' : me.car > .85 ? `Tu coche es de los mejores de ${cat}` : me.car > .6 ? 'Tu coche es bueno' : me.car > .3 ? 'Tu coche cumple' : 'Tu coche se queda corto');
  pon(!me.pts ? false : me.res > .6 ? true : me.res < .35 ? false : null, !me.pts ? 'Aún no has puntuado en los torneos oficiales' : `Vas ${me.pos}.º de la general`); pon(me.fam > .55 ? true : me.fam < .2 ? false : null, me.fam > .55 ? 'Tienes prestigio' : me.fam > .2 ? 'Te conocen un poco' : 'Casi nadie te conoce');
  const f = E.hi.find(h => h.i === t.i); if (f?.bien) { v += .06; pon(true, 'Ya corriste aquí y dejaste buen recuerdo'); } else if (f) { v -= .14; pon(false, 'Ya corriste aquí y no acabó bien'); } if (E.hi.some(h => teamOf(W, h.i)?.f === t.i && h.bien)) { v += .08; pon(true, 'Vienes de su cantera'); } if (E.rot && abs - E.rot < YEAR) { v -= .1; pon(false, 'Rompiste un contrato hace poco'); }
  const T = t.m.filter(m => m[0]).map(m => [m[0], V.get(m[0])?.v ?? 0]).sort((a, b) => a[1] - b[1]), sitio = t.m.length < PLAZAS ? 'libre' : T[0] && me.v > T[0][1] + .1 ? 'quita' : 'lleno'; if (sitio === 'lleno') pon(false, 'Están completos y todos rinden más que tú'); else if (sitio === 'libre') pon(true, 'Les falta un piloto');
  return { ok: v >= 0 && sitio !== 'lleno' && !!C.model, v, L, sitio, por: sitio === 'quita' ? T[0][0] : 0 };
}
export const animo = v => v > .2 ? ['Te quieren ya', '#6fdf92'] : v >= 0 ? ['Les interesas', '#b9d95a'] : v > -.12 ? ['Te falta poco', '#ffc73a'] : ['No les interesas', '#ff7a5e'];
/** ¿Está abierto fichar por otra? Sin contrato, siempre; con contrato, en las últimas semanas de su última temporada. */
export const abierto = C => { const c = mio(C); return !c || c.u <= C.season && C.week >= VENTANA && !C.esc.pre; };
/** Por qué no se le puede pedir plaza ahora mismo a una escudería, o ''. */
export function bloqueo(C, t) { const c = mio(C), E = C.esc, abs = C0.absOf(C); return t.k !== C.cat ? `Corre en ${M.catOf(t.k).name}` : c?.t === t.i ? 'Es la tuya' : E.pre ? 'Ya has firmado para el año que viene' : !abierto(C) ? `Tienes contrato hasta el final de la temporada ${c.u}` : E.of.some(o => o.t === t.i) ? 'Ya te ha hecho una oferta' : (E.no[t.i] || 0) > abs ? `No quiere hablar contigo ${(n => n === 1 ? 'esta semana' : `en ${n} semanas`)(E.no[t.i] - abs)}` : !C.model ? 'Necesitas un coche' : !C.acts ? 'Sin acciones esta semana' : ''; }
const base = (C, t, ren) => { const s = C0.absOf(C) * 31 + t.i, v = valores(C, t.k).get(0)?.v || .3, pay = Math.max(20, paga(t.k, talla(C.world, t), v, ren ? 1.03 + .06 * ambiente(C) / 100 : 1)); return { t: t.i, w: C0.absOf(C) + 3, g: trio([], s), ren: !!ren, m: { pay, part: 1, bonus: r10(pay * 4), years: ren ? 2 : 1, lv: 0 }, n: 0 }; };
/** Los tres contratos que tienes encima de la mesa al empezar la partida: de una modesta, una mediana y una ambiciosa, de las que buscan piloto. Más dinero, más exigencia. */
export const PRIMERAS = [['Modesta', -1, .8], ['Mediana', 0, 1], ['Ambiciosa', 1, 1.25]];
export function ofrece(C) { const L = teams(C.world, C.cat).filter(t => t.m.length < PLAZAS).sort((a, b) => a.fa - b.fa); if (mio(C) || L.length < 3) return false; const medio = (L[0].fa + L.at(-1).fa) / 2, h = Math.floor(hash(C.world.esc.s, 97) * 6), cerca = L.slice(1, -1).sort((a, b) => Math.abs(a.fa - medio) - Math.abs(b.fa - medio))[0]; C.esc.ini = [L[0], cerca, L.at(-1)].map((t, j) => { const o = base(C, t); return { ...o, w: 1e7, g: CLASES.map(K => K[(h + j) % K.length]), m: { ...o.m, pay: Math.max(20, r5(o.m.pay * .75)) /* quien no ha corrido nada cobra menos */, bonus: r10(o.m.bonus * .8 * PRIMERAS[j][2]), lv: PRIMERAS[j][1] } }; }); return true; }
/** Eliges uno de los tres, o ninguno (`j` = -1) y corres por libre. */
export function elige(C, j) { const o = C.esc.ini?.[j]; if (!C.esc.ini) return false; C.esc.ini = null; return !o || firma(C, o); }
/** Lo que te pedirían con esa oferta: los tres objetivos, ya con su cifra. */
export const pediria = (C, o, lv = o.m.lv) => { const t = teamOf(C.world, o.t); return trio(o.g, o.t).map(k => METAS[k].text(metaPara(C, t, k, lv))); };
/** Pides plaza: gasta una acción. Si les interesas, te hacen una oferta para sentarse a negociar. Devuelve {ok, text}. */
export function pide(C, id) {
  const t = teamOf(C.world, id); if (!t || bloqueo(C, t)) return null; C.acts--; const q = interes(C, t), abs = C0.absOf(C); if (q.ok) { C.esc.of = [...C.esc.of, base(C, t)].slice(-3); return { ok: true, text: `${t.j} te recibe en ${t.n}. Hay una oferta encima de la mesa.` }; }
  C.esc.no[t.i] = abs + 5; const why = q.L.filter(e => e.good === false).map(e => e.text.replace(/^./, c => c.toLowerCase())).slice(0, 2).join(' y '); return { ok: false, text: `${t.n} dice que no${why ? `: ${why}` : ''}. Puedes volver a intentarlo en cinco semanas.` };
}
/** Última temporada de un contrato: pasada la mitad del año, el que se firma vale también para el siguiente. */
export const hasta = (C, years, pre) => C.season + years - 1 + (pre || C.week >= 26 ? 1 : 0);

// ---------- entrar y salir ----------
const cuenta = (C, k, t, x, img, who) => M.report(C.world, C0.absOf(C), k, t, x, img, who), correo = (C, t, asunto, x, go = 'c-escuderia', same = '') => MAIL.post(C, { k: 'contrato', from: `${t.j}, ${t.n}`, t: asunto, x, go, same });
/** Las dos pegatinas de tu escudería: [{name, zone, esc: true}]. */
export const pegas = C => { const c = mio(C), t = mia(C); return t ? t.ad.map((a, i) => ({ name: a[0], zone: c.z[i], esc: true })) : []; };
const sitioLibre = C => freeSpot([...(C.deals || []), ...(mio(C)?.z || []).map(zone => ({ zone }))]);
/** Si su marca ya la llevas tú por tu cuenta, la escudería la cambia por otra. */
function sinRepetir(C, t) { for (const a of t.ad) if (C.deals.some(d => d.name === a[0])) a[0] = marcaPara(C, t, C0.absOf(C) + 7); }
function entra(C, t, m, g, abs, S) {
  const W = C.world, E = C.esc, corrido = C.ran.includes('gp') && abs === C0.absOf(C); if (t.m.length >= PLAZAS) { const V = valores(C, t.k), w = [...t.m].sort((a, b) => (V.get(a[0])?.v || 0) - (V.get(b[0])?.v || 0))[0]; t.x += puntosDe(C, t, w); t.m.splice(t.m.indexOf(w), 1); const p = quien(W, w[0]); if (p) cuenta(C, 'esc', `${M.nameOf(p)} pierde su sitio en ${t.n}`, `Lo ocupa ${nombre(C, 0)}. Vuelve al mercado sin escudería.`, 'car', p.i); }
  const u = S + m.years - 1; t.m.push([0, abs + (corrido ? 1 : 0), u, m.pay, 0]); E.c = { t: t.i, d: abs, u, pay: m.pay, part: m.part, bonus: m.bonus, gk: trio(g, t.i), lv: m.lv, g: null, sat: 60, amb: 55, te: [abs], z: [], v: false, mono: true, enc: null, esp: null, got: 0 }; E.of = []; E.pre = null; sinRepetir(C, t); E.c.z.push(sitioLibre(C)); E.c.z.push(sitioLibre(C)); sincroniza(W);
}
const lista = g => g.map(q => METAS[q.k].text(q.n).replace(/^./, c => c.toLowerCase())).join('; ');
const ponMeta = C => { const c = mio(C), t = mia(C); if (c) c.g = quedan(C) < 5 ? null : c.gk.map(k => ({ k, n: metaPara(C, t, k, c.lv) })); };
/** Firmas una oferta con lo negociado. Sin contrato, entras ya; con uno que acaba, queda firmado para el año que viene. */
export function firma(C, o, m = o.m) {
  const t = teamOf(C.world, o.t), c = mio(C); if (!t || t.k !== C.cat || !abierto(C)) return false; if (c) { C.esc.pre = { t: t.i, g: o.g, m: { ...m } }; C.esc.of = []; cuenta(C, 'esc', c.t === t.i ? `${nombre(C, 0)} renueva con ${t.n}` : `${nombre(C, 0)} correrá para ${t.n}`, `Contrato de ${many(m.years, 'temporada', 'temporadas')} a partir del año que viene.`, 'tu'); return true; }
  entra(C, t, m, o.g, C0.absOf(C), hasta(C, 1)); ponMeta(C); cuenta(C, 'esc', `${nombre(C, 0)} ficha por ${t.n}`, `Pone su coche y cobrará ${eur(m.pay)} al mes hasta el final de la temporada ${C.esc.c.u}.`, 'tu'); correo(C, t, `Bienvenido a ${t.n}`.replace('Bienvenido', 'Te damos la bienvenida'), `Los puntos de tus torneos oficiales suman desde hoy para la escudería. Tu coche lleva ya las pegatinas de ${t.ad.map(a => a[0]).join(' y ')}: elige dónde van.${C.esc.c.g ? ` Esta temporada te pedimos tres cosas: ${lista(C.esc.c.g)}.` : ''} «${t.le}».`, 'c-pegas'); return true;
}
/** Sales de la escudería. `bien`: si dejas buen recuerdo. */
function sale(C, bien) { const c = mio(C), t = mia(C), E = C.esc; if (!c) return null; const j = t.m.findIndex(yo); if (j >= 0) { t.x += puntosDe(C, t, t.m[j]); t.m.splice(j, 1); } t.v = C0.absOf(C) + 6; E.hi = [{ i: t.i, n: t.n, l: t.l, k: t.k, a: Math.floor(c.d / YEAR), b: C.season, got: c.got, bien }, ...E.hi.filter(h => h.i !== t.i)].slice(0, 12); E.c = null; sincroniza(C.world); return t; }
/** Se acaba tu contrato sin que nadie tenga la culpa: vendes la licencia de tu categoría, vuelves a empezar o dejas el volante. No se paga nada y lo que has sumado se queda en la escudería. Hay que llamarla antes de tocar tus puntos. */
export function despide(C, asunto, x) { if (!mio(C)) return null; const t = sale(C, true); C.esc.pre = null; C.esc.of = []; if (asunto) correo(C, t, asunto, x, 'c-escuderias'); return t; }
/** Corre otra persona: su historial con las escuderías empieza en blanco. Lo que pasa en el mundo, como los fichajes del año, sigue. */
export function releva(C, was) { if (!C.esc) return; const t = despide(C, 'Gracias por todo', `El contrato era con ${was} y se acaba con su retirada. La puerta queda abierta: cuando tengas resultados, siéntate conmigo.`), mer = C.esc.mer; C.esc = { ...nuevo(), mer }; return t; }
/** Lo que cuesta romper tu contrato: el sueldo de cuatro meses. */
export const clausula = C => mio(C) ? r10(mio(C).pay * 4) : 0;
export function rompe(C) { const v = clausula(C); if (!mio(C) || C.money < v) return false; C.money -= v; const t = sale(C, false); C.esc.pre = null; C.esc.rot = C0.absOf(C); C.esc.no[t.i] = C0.absOf(C) + YEAR; cuenta(C, 'esc', `${nombre(C, 0)} rompe con ${t.n}`, `Paga ${eur(v)} de cláusula y se queda sin escudería.`, 'tu'); return true; }
/** La oferta que tienes de una escudería, si sigue en pie; y cómo presenta el jefe a los suyos. */
export const mira = (C, id) => C.esc?.of.find(o => o.t === id);
export function presenta(C, id) { const t = teamOf(C.world, id), q = puesto(C, t), a = q.L.find(e => e.i); return `${a ? `${nombre(C, a.i)} es quien más puntos trae` : 'Estamos empezando'}. Vamos ${q.pos}.ª del campeonato de escuderías${t.ti ? ` y lo hemos ganado ${many(t.ti, 'vez', 'veces')}` : ''}. ¿Qué me dices?`; }
/** Rechazas una oferta. */
export function rechaza(C, id) { const n = C.esc.of.length; C.esc.of = C.esc.of.filter(o => o.t !== id); if (C.esc.of.length < n) C.esc.no[id] = C0.absOf(C) + 6; return C.esc.of.length < n; }
/** Mueve una de las dos pegatinas de la escudería al sitio de al lado; si hay otra, se cambian. Y quitar o poner su vinilo. */
export function mueve(C, i, d) { const c = mio(C); if (!c) return false; const z = SPOTS[(SPOTS.indexOf(c.z[i]) + d + SPOTS.length) % SPOTS.length]; cambiaSitio(C, z, c.z[i]); c.z[i] = z; return true; }
/** Quien esté en `z` pasa a `a`. */
export function cambiaSitio(C, z, a) { const d = C.deals.find(e => e.zone === z), c = mio(C); if (d) d.zone = a; else if (c?.z.includes(z)) c.z[c.z.indexOf(z)] = a; }
/** Si vas de uniforme: el mono de la escudería, para ti y para tus mecánicos. En una partida de antes, quien se había hecho su propio mono lo conserva hasta que diga otra cosa. */
export const uniformado = C => { const c = mio(C), g = C.pilot?.garb; return !!c && !!mia(C) && (c.mono ?? !(g && ['suit', 'c1', 'c2', 'c3'].some(k => g[k]))); };
export function ponUniforme(C, on) { const c = mio(C); if (!c) return false; c.mono = !!on; return true; }
export function vinilo(C, on) { const c = mio(C); if (!c) return false; c.v = !!on; if (on) C.livery = ''; return true; }

// ---------- sus patrocinadores ----------
/** Una marca nueva: de su categoría o de abajo, que no lleve ya y que no choque con las tuyas si corres para ella. */
function marcaPara(C, t, s) { const mine = mio(C)?.t === t.i || C.esc?.pre?.t === t.i, no = new Set([...t.ad.map(a => a[0]), ...(mine ? C.deals.map(d => d.name) : [])]), L = NAMES.filter(n => plays(n, t.k) && !no.has(n)), P = L.filter(n => BRANDS[n].cat === t.k), K = P.length > 1 && hash(s, 11) < .8 ? P : L; return K[Math.floor(hash(s * 7 + t.i, 3) * K.length)]; }
function marcas(C, t, abs) { for (const a of t.ad) if (abs >= a[1]) { const was = a[0]; a[0] = marcaPara(C, t, abs + was.length); a[1] = abs + 26 + Math.floor(hash(abs + t.i, was.length) * 40); if (mio(C)?.t === t.i) correo(C, t, `Cambiamos ${was} por ${a[0]}`, `Se acaba el contrato con ${was}. Desde esta semana llevas la pegatina de ${a[0]} en el mismo sitio. Puedes moverla cuando quieras.`, 'c-pegas'); } }

// ---------- nacer ----------
/** Crea las escuderías de una partida: cada una con su nombre, su logotipo, su jefe, su fama y sus cinco. No gasta el azar del mundo. */
export function crea(C, abs = C0.absOf(C)) {
  const W = C.world, s = (W.seed ^ W.ps[0].i * 97 ^ abs * 7919) >>> 0 || 1, r = M.seq(s), K = 'PTX', all = inventa(s, CUANTAS.P + CUANTAS.T + CUANTAS.X), T = []; W.esc = { s, T, rep: 1 };
  for (const k of K) { const n = CUANTAS[k]; for (let i = 0; i < n; i++) { const q = all.pop(), na = NATIONS[Math.floor(r() * NATIONS.length)], f = firstNames(na), l = lastNames(na), t = { i: T.length + 1, k, n: q.n, co: q.co, l: q.l, le: q.le, na, j: `${f[Math.floor(r() * f.length)]} ${l[Math.floor(r() * l.length)]}`, y: 1952 + Math.floor(r() * 70), fa: Math.round(8 + 84 * (i + r() * .6) / n), e: 0, f: 0, ad: [], m: [], x: 0, g: [0, 0, 0, 0], h: [], ti: 0, v: abs }; t.ti = Math.max(0, Math.floor((2024 - t.y) / 15 * t.fa / 100)); T.push(t); for (let j = 0; j < 2; j++) t.ad.push([marcaPara(C, t, s % 9999 + j * 77), abs + 6 + Math.floor(r() * 52)]); } }
  for (const [a, b] of ['PT', 'TX']) { const up = teams(W, b); for (const t of teams(W, a)) t.f = up[Math.floor(r() * up.length)].i; } // de quién es la cantera
  for (const k of K) { const V = valores(C, k, abs), Q = nivel(C, k, V), pool = W.ps.filter(p => p.k === k).map(p => [p, Q.get(p.i) + r() * .1]).sort((a, b) => b[1] - a[1]).map(q => q[0]), L = teams(W, k).sort((a, b) => b.fa - a.fa), corto = new Set([...L].slice(3).sort(() => r() - .5).slice(0, HUECOS[k])); reparte(C, L, pool, V, r, abs, C.season, corto); for (const t of L) for (const m of t.m) m[1] = inicio(abs); /* lo que ya habían sumado este año cuenta */ historia(C, k, abs); }
  sincroniza(W); return W.esc;
}
/** Una partida de antes de la 1.22.6 tenía a los buenos repartidos casi al azar: se reparten de nuevo, una sola vez. Lo sumado se queda en cada escudería, y la tuya no cambia. */
function reordena(C) {
  const W = C.world, abs = C0.absOf(C), r = M.seq(W.esc.s ^ 6151), mine = mia(C); W.esc.rep = 1; for (const { id: k } of M.CLASSES) { const V = valores(C, k, abs), Q = nivel(C, k, V), L = teams(W, k).filter(t => t !== mine).sort((a, b) => b.fa - a.fa), corto = new Set(L.filter(t => t.m.length < PLAZAS)), fijos = new Set(mine?.m.map(m => m[0])); for (const t of L) { for (const m of t.m) t.x += puntosDe(C, t, m, abs - 1); t.m = []; } reparte(C, L, W.ps.filter(p => p.k === k && !fijos.has(p.i)).sort((a, b) => Q.get(b.i) - Q.get(a.i)), V, r, abs, C.season, corto); }
  sincroniza(W); cuenta(C, 'esc', 'Las grandes escuderías se llevan a los mejores', 'Semana loca de fichajes en las tres categorías: quien tiene más nombre ha ido a por quien tiene mejores manos.', 'car'); MAIL.post(C, { k: 'carrera', from: 'Federación de Automovilismo', t: 'Las escuderías se reordenan', x: 'Las mejores escuderías han fichado a los mejores pilotos, y las pequeñas buscan promesas. Los puntos del campeonato se quedan como estaban.', go: 'c-escuderias', same: 'esc-orden' });
}
/** El año anterior, para que la primera temporada no salga en blanco. */
function historia(C, k, abs) { const a = inicio(abs), L = teams(C.world, k).map(t => [t, t.m.reduce((n, m) => n + (quien(C.world, m[0])?.r || []).reduce((s, q) => q[0] < a && q[2] === k ? s + q[1] : s, 0), 0)]).sort((x, y) => y[1] - x[1]); L.forEach(([t, pts], i) => { if (pts) t.h = [[C.season - 1, i + 1, pts]]; }); }
/** Reparte pilotos, del mejor al peor de `pool`: las escuderías grandes eligen antes, y su segunda llamada llega antes que la primera de las pequeñas. `corto`: las que se quedan con cuatro. Devuelve los fichajes, [{p, t, v}], y las calabazas. */
function reparte(C, L, pool, V, r, abs, S, corto = new Set(), was, sale) {
  const out = [], no = [], W = C.world, T = L.length, { paso, suerte } = ELIGE[L[0]?.k] || ELIGE.P, turnos = L.flatMap((t, i) => Array.from({ length: PLAZAS }, (_, n) => [t, n, n * T * paso + i + (r() - .5) * T * suerte])).sort((a, b) => a[2] - b[2]);
  for (const [t, n] of turnos) {
    const cupo = corto.has(t) ? PLAZAS - 1 : PLAZAS; if (t.m.length > n || t.m.length >= cupo || !pool.length) continue; const q = talla(W, t), bar = exige(W, t), L2 = pool.filter(p => sale?.get(p.i) !== t.i), list = L2.length ? L2 : pool; let j = 0;
    // también ellos dicen que no: quien se ve para más, o a quien no le llega el dinero, espera otra llamada
    while (was && j < list.length - 1 && j < 3 && r() < .1 + Math.max(0, (V.get(list[j].i)?.v || 0) - bar) * .5) { no.push({ p: list[j], t }); j++; }
    const p = list[j], v = V.get(p.i)?.v || 0; pool.splice(pool.indexOf(p), 1); const pay = Math.max(20, paga(t.k, q, v, .9 + ser(p).amb * .25)); t.m.push([p.i, abs, S + (r() < .5 ? 0 : r() < .7 ? 1 : 2), pay, 0]); out.push({ p, t, v, pay }); } return { out, no };
}

// ---------- la semana ----------
/** Una semana más, antes de cambiar la fecha: vacantes, sueldos, marcas, tu relación con el jefe y, la última del año, el cierre. Devuelve lo que ha pasado contigo: [{good, gain, short, text}]. */
export function semana(C) {
  const W = C.world, abs = C0.absOf(C), out = [], c = mio(C), fin = abs % YEAR === YEAR - 1, mes = cierraMes(abs), ps = new Map(W.ps.map(p => [p.i, p]));
  if (c && !fin && C.cat !== mia(C).k) despide(C, 'Te vas de la categoría', 'Aquí corremos en otra categoría, así que tu contrato se acaba. Sin rencores: ya sabes dónde estamos.'); else if (c && !fin) confianza(C, abs, out);
  for (const t of W.esc.T) { for (const m of t.m) m[4] = puntosDe(C, t, m, abs); const n = t.m.length; if (!fin) { t.m = t.m.filter(m => { const p = ps.get(m[0]), ok = !m[0] ? C.cat === t.k : p && p.k === t.k; if (!ok) t.x += m[4]; return ok; }); if (t.m.length < n) t.v = abs + 3 + Math.floor(hash(abs, t.i) * 9); }
    if (mes) { const q = talla(W, t); t.g[0] += Math.round(anuncio(t.k, q) * 2); t.g[3] += Math.round(gasto(t.k, q)); for (const m of t.m) { const v = m[0] ? m[3] : sueldo(C); t.g[2] += v; if (m[0]) { const p = ps.get(m[0]); if (p) p.e += v; } else { C.money += v; c.got += v; out.push({ good: true, gain: v, sal: true, short: `Sueldo de ${t.co}`, text: `${t.n} te paga ${eur(v)} de sueldo.` }); } } }
    marcas(C, t, abs); }
  if (!fin) sucesos(C, abs, out);
  if (fin) cierre(C, abs, out); else { const r = M.seq(W.esc.s ^ abs * 104729); for (const { id: k } of M.CLASSES) { const L = teams(W, k).filter(t => t.m.length < PLAZAS); let sobra = L.length - HUECOS[k]; for (const t of L.filter(t => abs >= t.v).sort((a, b) => a.m.length - b.m.length)) { if (sobra-- < 1) break; sincroniza(W); const V = valores(C, k, abs), Q = nivel(C, k, V), F = libres(W, k).sort((a, b) => Q.get(b.i) - Q.get(a.i)); if (!F.length) break; const n = t.m.length, { out: [f] } = reparte(C, [t], F, V, r, abs + 1, C.season); if (f) { if (t.m.length > n + 1) t.m.length = n + 1; cuenta(C, 'esc', `${M.nameOf(f.p)}, al rescate de ${t.n}`, `Ocupa la plaza libre hasta el final de la temporada. Llevaba meses esperando una llamada.`, 'car', f.p.i); } } } }
  sincroniza(W); return out;
}
// ---------- el ambiente y lo que pasa dentro ----------
/** Sube o baja lo contento que está el jefe contigo. Hablando no te echan: eso solo pasa por los resultados. */
export const jefe = (C, d) => { const c = mio(C); if (c) c.sat = Math.round(clamp(c.sat + d, 1, 100)); };
/** El ambiente con tus compañeros, de 0 a 100. Con `d`, lo mueve. */
export const ambiente = (C, d = 0) => { const c = mio(C); if (!c) return 0; return c.amb = Math.round(clamp(c.amb + d, 0, 100)); };
export const BUENO = 75, MALO = 25, clima = v => v >= BUENO ? ['Sois una piña', '#6fdf92'] : v >= 50 ? ['Os lleváis bien', '#b9d95a'] : v >= MALO ? ['Cada uno a lo suyo', '#ffc73a'] : ['Casi no os habláis', '#ff5a3e'];
/** Sube tu sueldo: `x`, por cuánto. Devuelve el nuevo. */
export function sube(C, x) { const c = mio(C), m = mia(C)?.m.find(yo); if (!c) return 0; c.pay = Math.max(c.pay + 5, r5(c.pay * x)); if (m) m[3] = c.pay; return c.pay; }
/** Los dos pilotos libres que encajan en tu escudería, el de más puntos primero, y lo que lleva sumado uno libre. */
export const candidatos = C => { const t = mia(C); if (!t) return []; const V = valores(C, t.k), bar = exige(C.world, t), L = libres(C.world, t.k).filter(p => (V.get(p.i)?.v || 0) >= bar - .3).sort((a, b) => V.get(b.i).pts - V.get(a.i).pts || a.i - b.i); return [L[0], L[Math.min(3, L.length - 1)]].filter((p, i, A) => p && A.indexOf(p) === i); };
export const puntosLibre = (C, i) => (p => p ? M.sumOf(p.r, C0.absOf(C), p.k) : 0)(quien(C.world, i));
/** Ficha para tu escudería a quien has elegido tú, hasta final de año. */
export function trae(C, i) { const t = mia(C), p = quien(C.world, i); if (!t || !p || p.y || p.k !== t.k || t.m.length >= PLAZAS) return false; t.m.push([p.i, C0.absOf(C) + 1, C.season, Math.max(20, paga(t.k, talla(C.world, t), valores(C, t.k).get(p.i)?.v || 0, .9 + ser(p).amb * .25)), 0]); sincroniza(C.world); cuenta(C, 'esc', `${M.nameOf(p)} ficha por ${t.n}`, `Ocupa la plaza libre. ${nombre(C, 0)} dio su nombre.`, 'car', p.i); return true; }
/** Lo que les pasa a las escuderías, a todas por igual y también a la tuya. `w`: lo que pesa; `hace(C, t, s)`: lo aplica y devuelve {good, t: titular, x: lo que ha pasado}, o nada si no puede ser. El dinero entra o sale de las cuentas que se reparten a final de año. */
export const SUCESOS = {
  inversor: { w: 1, hace: (C, t) => { const v = Math.round(anuncio(t.k, talla(C.world, t)) * 1.5); t.g[0] += v; return { good: true, t: `${t.n} encuentra un inversor`, x: `Pone ${eur(v)} este año y solo pide un asiento en el box.` }; } },
  robo: { w: 1, hace: (C, t) => { const v = Math.round(anuncio(t.k, talla(C.world, t)) * 1.2); t.g[3] += v; return { t: `Roban en el taller de ${t.n}`, x: `Se llevan herramientas y dos motores de repuesto. Reponerlo cuesta ${eur(v)}.` }; } },
  taller: { w: .8, hace: (C, t) => { const v = Math.round(gasto(t.k, talla(C.world, t)) * 1.1); t.g[3] += v; t.fa = Math.min(99, t.fa + 4); return { good: true, t: `${t.n} estrena taller`, x: `Cuesta ${eur(v)}, pero ahora caben los cinco coches y hasta una mesa de ping-pong.` }; } },
  documental: { w: .8, hace: (C, t) => { const v = Math.round(anuncio(t.k, talla(C.world, t)) * .7); t.g[0] += v; t.fa = Math.min(99, t.fa + 5); return { good: true, t: `Graban un documental sobre ${t.n}`, x: `La productora paga ${eur(v)}. Lo mejor, dicen, son las discusiones por la música del taller.` }; } },
  relevo: { w: .5, hace: (C, t, s) => { const f = firstNames(t.na), l = lastNames(t.na), was = t.j, j = `${f[Math.floor(hash(s, 61) * f.length)]} ${l[Math.floor(hash(s, 67) * l.length)]}`; if (j === was) return null; t.j = j; if (mio(C)?.t === t.i) jefe(C, Math.round((58 - mio(C).sat) * .6)); return { good: null, t: `${j} dirige ahora ${t.n}`, x: `${was} deja el puesto y se queda en casa los domingos. Quien llega dice que aquí todo el mundo empieza de cero.` }; } },
  bronca: { w: .7, hace: (C, t, s) => { const L = t.m.filter(m => m[0]); if (L.length < 4 || C.week > 40) return null; const [a, b] = [...L].sort((x, y) => x[4] - y[4]), p = quien(C.world, a[0]), q = quien(C.world, b[0]); if (!p || !q) return null; t.x += puntosDe(C, t, a); t.m.splice(t.m.indexOf(a), 1); t.v = C0.absOf(C) + 3 + Math.floor(hash(s, 71) * 5); ambiente(C, mio(C)?.t === t.i ? -6 : 0); return { t: `${M.nameOf(p)} se va de ${t.n} dando un portazo`, x: `Discutió con ${M.nameOf(q)} por un sitio en el box. Queda una plaza libre.`, who: p.i }; } },
};
const SUCEDE = .04;
function sucesos(C, abs, out) { const W = C.world, K = Object.keys(SUCESOS), all = K.reduce((n, k) => n + SUCESOS[k].w, 0), top = new Set(tabla(C, C.cat, abs).slice(0, 5).map(q => q.t.i)); for (const t of W.esc.T) { const s = (W.esc.s % 99991) * 7 + t.i * 1009 + abs; if (hash(s, 53) > SUCEDE) continue; let r = hash(s, 59) * all; const k = K.find(k => (r -= SUCESOS[k].w) <= 0), e = k && SUCESOS[k].hace(C, t, s); if (!e) continue; const mia = mio(C)?.t === t.i; if (mia || top.has(t.i) && hash(s, 73) < .4) cuenta(C, 'esc', e.t, e.x, 'car', e.who); if (mia) { correo(C, t, e.t, e.x); out.push({ good: !!e.good, short: `Novedades en ${t.co}`, text: `${e.t}.` }); } } }
/** Lo que trae el ambiente cada semana: con uno bueno, a veces te pasan las notas del próximo torneo; con uno malo, el jefe se cansa. Solo, vuelve poco a poco al medio. */
function convive(C, t, c, abs) { if (abs % 3 === 0 && c.amb !== 55) c.amb += c.amb > 55 ? -1 : 1; const s = W0(C) + abs; if (c.amb >= BUENO && C.prep.scout !== C0.nextEvent(C).abs && hash(s, 79) < .22) { const m = t.m.filter(m => m[0]); if (m.length) { C.prep.scout = C0.nextEvent(C).abs; correo(C, t, 'Tus compañeros te echan una mano', `${nombre(C, m[Math.floor(hash(s, 83) * m.length)][0])} te ha dejado sus notas del próximo torneo en la taquilla: la vuelta que hace falta en cada circuito.`, 'c-escuderia', 'esc-notas'); } } else if (c.amb < MALO && hash(s, 89) < .25) jefe(C, -2); }

// ---------- los encargos del jefe ----------
/** Lo que pide el jefe para un torneo, algunas semanas: {k, n, abs, v: lo que paga}. `mira`: con el resultado [semana, puntos, categoría, puesto, nivel], ¿cumplido? */
export const ENCARGOS = {
  puesto: { text: (C, e) => e.n === 1 ? 'Ganar el torneo' : `Acabar entre los ${e.n} primeros del torneo`, mira: (C, e, q) => q[3] <= e.n },
  delante: { text: (C, e) => `Sumar más puntos que ${nombre(C, e.n)}`, mira: (C, e, q) => q[1] > (quien(C.world, e.n)?.r.find(r => r[0] === e.abs)?.[1] || 0) },
};
/** Tu encargo de esta semana, o null. */
export const encargo = C => { const e = mio(C)?.enc; return e && e.abs === C0.absOf(C) ? { ...e, text: ENCARGOS[e.k].text(C, e) } : null; };
function encarga(C, t, c, abs) {
  c.enc = null; if (!M.eventOf(abs, C.cat) || abs < c.d + 2 || hash(W0(C) + abs, 23) > .45) return; const L = C.pts.filter(q => q[2] === C.cat).slice(-3), r = hash(W0(C) + abs, 29); if (L.length < 2) return;
  const mate = t.m.filter(m => m[0]).sort((a, b) => Math.abs(b[4] - puntosDe(C, t, t.m.find(yo))) - Math.abs(a[4] - puntosDe(C, t, t.m.find(yo)))).at(-1), e = r < .4 && mate ? { k: 'delante', n: mate[0] } : { k: 'puesto', n: clamp(Math.min(Math.round(L.reduce((s, q) => s + q[3], 0) / L.length * .8), (espera(C)?.n || 10) - 1), 1, 9) }; c.enc = { ...e, abs, v: Math.max(20, r5(c.pay * (r < .7 ? .6 : .8))) };
  correo(C, t, 'Un encargo para esta semana', `${ENCARGOS[e.k].text(C, e)}. Si lo consigues, hay ${eur(c.enc.v)} para ti, y me acordaré. Si no sale, tampoco se acaba el mundo.`, 'c-escuderia', 'esc-enc');
}
const W0 = C => C.world.esc.s % 99991;
/** Cómo está el jefe contigo, de 0 a 100: sube y baja con cada torneo. */
export const humor = s => s >= 78 ? ['Encantado contigo', '#6fdf92'] : s >= 50 ? ['Contento', '#b9d95a'] : s >= 25 ? ['Con dudas', '#ffc73a'] : ['A punto de echarte', '#ff5a3e'];
function confianza(C, abs, out) {
  const c = mio(C), t = mia(C), was = c.sat, ev = M.eventOf(abs, C.cat); if (!ev || abs < c.d) return; const q = C.pts.find(q => q[0] === abs), pide = c.esp?.[0] === abs ? clamp(c.esp[1] + 1.5, 4, 9.5) : 6.5 /* se mide contra lo que esperaban de ti */, d = q ? clamp((pide - q[3]) * 1.3 + (q[4] === 1 ? 2 : 0), -6, 8) : -9; c.sat = Math.round(clamp(c.sat + d, 0, 100)); if (c.enc?.abs === abs) { const e = c.enc, bien = !!q && ENCARGOS[e.k].mira(C, e, q), text = ENCARGOS[e.k].text(C, e); c.enc = null; if (bien) { C.money += e.v; c.got += e.v; c.sat = Math.min(100, c.sat + 5); } else c.sat = Math.max(0, c.sat - 2); out.push({ good: bien, ...(bien && { gain: e.v }), short: `Encargo de ${t.co}`, text: bien ? `Encargo cumplido: ${text[0].toLowerCase()}${text.slice(1)}. ${t.n} te paga ${eur(e.v)}.` : `Encargo sin cumplir: ${text[0].toLowerCase()}${text.slice(1)}.` }); }
  if (c.sat <= 0) { const v = c.pay * 2; C.money += v; c.got += v; sale(C, false); C.esc.no[t.i] = abs + YEAR; C.esc.pre = null; correo(C, t, 'Hasta aquí hemos llegado', `Llevamos meses esperando resultados y no llegan. Rescindimos tu contrato. Te pagamos ${eur(v)}, dos meses, y te deseamos suerte.`); cuenta(C, 'esc', `${t.n} prescinde de ${nombre(C, 0)}`, 'La escudería busca ya a otro piloto.', 'tu'); out.push({ good: false, short: `${t.co} te echa`, text: `${t.n} rescinde tu contrato y te paga ${eur(v)}.` }); }
  else if (c.sat < 25 && was >= 25) correo(C, t, 'Tenemos que hablar', `Esto no es lo que firmamos. ${q ? `Un ${q[3]}.º puesto no nos sirve.` : 'Ni siquiera te presentaste al torneo.'} Si no cambia pronto, tendré que buscar a otro piloto.`); else if (c.sat >= 78 && was < 78) correo(C, t, 'El taller entero habla de ti', 'Así se corre. Sigue así y cuando se acabe el contrato nos sentamos a mejorarlo.');
}
/** Fin de temporada: campeonato, premios, reparto, objetivos y mercado de fichajes. */
function cierre(C, abs, out) {
  const W = C.world, S = C.season, ps = new Map(W.ps.map(p => [p.i, p])), c = mio(C), t0 = mia(C), res = c ? metas(C, abs) : [], bien = res.filter(q => q.ok), cobra = bien.reduce((s, q) => s + q.v, 0), mercado = {};
  for (const { id: k, name } of M.CLASSES) {
    const L = tabla(C, k, abs), n = L.length; L.forEach((q, i) => { const { t } = q, K = cuentas(C, t, i + 1); t.g[1] = K.pre; const sum = q.L.reduce((s, e) => s + e.pts, 0); for (const e of q.L) { const m = e.m, v = porcion(K.bote, e.pts, sum, abs + 1 - Math.max(m[1], inicio(abs))); if (e.i) { const p = ps.get(e.i); if (p) p.e += r5(v); } else { const v2 = r5(v * c.part); C.money += v2; c.got += v2; C.esc.last = { s: S, n: t.n, l: t.l, k, pos: i + 1, of: n, pts: q.pts, mine: e.pts, in: q.L.indexOf(e) + 1, ben: K.ben, bote: K.bote, rep: v2, meta: res.length ? { L: res.map(q => [q.text, q.ok]), bonus: cobra } : null }; if (v2) out.push({ good: true, gain: v2, short: `Reparto de ${t.co}`, text: `${t.n} acaba ${i + 1}.ª y reparte beneficios: te tocan ${eur(v2)}.` }); } }
      t.e = Math.round(clamp(t.e * .5 + K.ben * (1 - REPARTO), -PREMIO[k], PREMIO[k] * 2)); t.fa = Math.round(clamp(t.fa * .62 + (94 - 84 * i / Math.max(1, n - 1)) * .38 + (i ? 0 : 3), 3, 99)); t.h = [[S, i + 1, q.pts], ...t.h].slice(0, 8); if (!i) t.ti++; t.x = 0; t.g = [0, 0, 0, 0]; });
    const w = L[0]; cuenta(C, 'esc', `${w.t.n}, campeona de escuderías de ${name}`, `Suma ${w.pts} puntos, ${w.pts - L[1].pts} más que ${L[1].t.n}. Quien más ha puesto es ${nombre(C, w.L[0].i)}, con ${w.L[0].pts}.`, w.L[0].i ? 'car' : 'tu', w.L[0].i || undefined);
    if (t0?.k === k && c) { const q = L.find(q => q.t === t0); if (q.pos === 1) { FAMA.gain(C, 1.5); out.push({ good: true, short: 'Campeonato de escuderías', text: `¡${t0.n} gana el campeonato de escuderías!` }); } if (res.length) { C.money += cobra; c.got += cobra; c.sat = Math.round(clamp(c.sat - 20 + 35 * bien.length / res.length, 1, 100)); out.push({ good: bien.length * 2 > res.length, ...(cobra && { gain: cobra }), short: `Objetivos de ${t0.co}`, text: bien.length ? `Cumples ${bien.length === res.length ? res.length > 1 ? `los ${res.length} objetivos` : 'el objetivo' : `${bien.length} de ${res.length} objetivos`} de ${t0.n}: te pagan ${eur(cobra)}.` : `No cumples ningún objetivo de ${t0.n}. Te quedas sin la prima.` }); }
      correo(C, t0, `Hemos acabado ${q.pos}.ª de ${L.length}`, `Has puesto ${q.L.find(e => !e.i).pts} de nuestros ${q.pts} puntos. ${C.esc.last.rep ? `De los beneficios te tocan ${eur(C.esc.last.rep)}.` : 'Este año no ha habido beneficios que repartir.'} ${res.length ? bien.length ? `Y has cumplido ${bien.length} de ${many(res.length, 'objetivo', 'objetivos')}: ${eur(cobra)} más.` : 'De lo que firmamos no se ha cumplido nada.' : ''}`.trim()); }
  }
  // tu sitio para el año que viene
  if (c) { const pre = C.esc.pre, mal = c.sat < 25, cambia = C.cat !== t0.k; if (cambia) { const v = c.pay * 2; if ('PTX'.indexOf(C.cat) > 'PTX'.indexOf(t0.k)) { C.money += v; out.push({ good: true, gain: v, short: `Despedida de ${t0.co}`, text: `Subes de categoría y ${t0.n} se despide con ${eur(v)}.` }); correo(C, t0, 'Te has ganado el salto', `Aquí se te queda pequeño. Te damos dos sueldos, ${eur(v)}, y un aplauso. ${t0.f && teamOf(W, t0.f) ? `Nuestra casa grande es ${teamOf(W, t0.f).n}: les he hablado de ti.` : ''}`.trim(), 'c-escuderias'); } sale(C, true); C.esc.pre = null; } else if (pre) { if (pre.t !== c.t || mal) sale(C, !mal); if (mal && pre.t === c.t) C.esc.pre = null; } else if (c.u <= S || mal) { sale(C, !mal && c.sat >= 45); correo(C, t0, mal ? 'No contamos contigo' : 'Se acaba tu contrato', mal ? 'Este año no ha funcionado. Buscaremos a otro piloto para la temporada que viene.' : 'Quedas libre. Si quieres volver, ya sabes dónde estamos.', 'c-escuderias'); out.push({ good: false, short: 'Sin escudería', text: `Te quedas sin escudería: ${mal ? `${t0.n} no cuenta contigo` : `se acaba tu contrato con ${t0.n}`}.` }); } }
  const pre = C.esc.pre, r = M.seq(W.esc.s ^ abs * 15485863); if (pre && teamOf(W, pre.t)?.k === C.cat) { const t = teamOf(W, pre.t), same = mio(C)?.t === t.i; if (same) { const m = t.m.find(yo), { z, v, sat, amb, te, d, got, mono } = c; t.m.splice(t.m.indexOf(m), 1); C.esc.c = null; entra(C, t, pre.m, pre.g, abs + 1, S + 1); Object.assign(C.esc.c, { z, v, sat, amb, te, d, got }); if (mono === undefined) delete C.esc.c.mono; else C.esc.c.mono = mono; } else entra(C, t, pre.m, pre.g, abs + 1, S + 1); } C.esc.pre = null;
  for (const { id: k } of M.CLASSES) mercado[k] = fichajes(C, k, abs, S + 1, r);
  for (const k of 'PTX') { const F = mercado[k].out.filter(f => f.de !== f.t.i).sort((a, b) => b.v - a.v); for (const f of F.slice(0, k === C.cat ? 3 : 1).reverse()) { const de = f.de && teamOf(W, f.de); cuenta(C, 'esc', `${M.nameOf(f.p)} ficha por ${f.t.n}`, `${de ? `Deja ${de.n}.` : 'Estaba sin escudería.'} Cobrará ${eur(f.pay)} al mes.${f.t.f && de?.f === f.t.i ? ' Sube desde la cantera.' : ''}`, 'car', f.p.i); } const n = mercado[k].no[0]; if (n && k === C.cat) cuenta(C, 'esc', `${M.nameOf(n.p)} le dice que no a ${n.t.n}`, 'No se han puesto de acuerdo. Prefiere esperar una oferta mejor.', 'car', n.p.i); }
  C.esc.mer = { s: S + 1, L: mercado[C.cat].out.filter(f => f.de !== f.t.i).sort((a, b) => b.v - a.v).slice(0, 12).map(f => [f.p.i, f.de || 0, f.t.i]) };
}
/** Renuevan, despiden y fichan. Cada escudería mira lo mismo que mira de ti. */
function fichajes(C, k, abs, S, r) {
  const W = C.world, V = valores(C, k, abs), Q = nivel(C, k, V), L = teams(W, k).sort((a, b) => b.fa - a.fa), de = new Map(W.ps.map(p => [p.i, p.y?.[0] || 0])), sale = new Map() /* las figuras que se van no vuelven a la misma puerta */, figura = new Set(k === 'X' ? [...V].filter(q => q[0] && q[1].pts).sort((a, b) => b[1].pts - a[1].pts).slice(0, FIGURAS).map(q => q[0]) : []); for (const t of L) { const bar = exige(W, t), gana = +(t.h[0]?.[1] === 1); t.m = t.m.filter(m => { if (!m[0]) return true; const p = quien(W, m[0]); if (!p || p.k !== k) return false; const v = Q.get(m[0]) || 0; if (v > bar + GRANDE && r() < SALTA) return sale.set(m[0], t.i) && false; if (figura.has(m[0]) && r() > (m[2] >= S ? 1 - CLAUSULA[gana] : SEGUIR[gana])) return sale.set(m[0], t.i) && false; if (m[2] >= S) return v >= bar - .32 || r() < .5; if (v < bar - .12 || r() > .4 + ser(p).apego * .4) return false; m[2] = S + (r() < .6 ? 0 : 1); m[3] = Math.max(20, paga(k, talla(W, t), V.get(m[0])?.v || 0, .9 + ser(p).amb * .25)); return true; }); for (const m of t.m) m[4] = 0; t.v = abs + 5 + Math.floor(r() * 10); }
  const mine = mio(C)?.t, corto = new Set(L.slice(2).filter(t => t.m.length < PLAZAS && t.i !== mine).sort(() => r() - .5).slice(0, HUECOS[k])), dentro = new Set(L.flatMap(t => t.m.map(m => m[0]))), pool = W.ps.filter(p => p.k === k && !dentro.has(p.i)).sort((a, b) => Q.get(b.i) - Q.get(a.i)), out = reparte(C, L.sort((a, b) => b.fa - a.fa), pool, V, r, abs + 1, S, corto, true, sale); for (const f of out.out) f.de = de.get(f.p.i); return out;
}
/** Con la fecha ya cambiada: caducan las ofertas, llegan otras y se pone el objetivo del año. */
export function llega(C) {
  const W = C.world, abs = C0.absOf(C), E = C.esc, c = mio(C), t = mia(C); E.of = E.of.filter(o => { const ok = o.w >= abs && teamOf(W, o.t)?.k === C.cat; return ok; }); for (const k in E.no) if (E.no[k] <= abs) delete E.no[k];
  if (c) { convive(C, t, c, abs); encarga(C, t, c, abs); } if (c && C.week === 0) { ponMeta(C); if (c.g) correo(C, t, `Temporada ${C.season}: lo que esperamos de ti`, `Tus tres objetivos: ${lista(c.g)}. Por cada uno que cumplas, ${eur(prima(c))} al acabar el año.`, 'c-objetivos', 'esc-meta'); }
  if (c && C.week === VENTANA && c.u <= C.season && c.sat >= 45 && !E.pre) { E.of.push({ ...base(C, t, true), w: abs + 11 }); correo(C, t, 'Queremos que sigas', `Tu contrato acaba este año. Hay una oferta encima de la mesa para que te quedes. Tienes hasta la última semana.`, 'c-escuderia'); return; }
  if (!abierto(C) || !C.model || C.races < 3 || E.of.length > 1 || hash(W.esc.s % 99991 + abs * 13, 7) > (c ? .3 : .24)) return; const L = teams(W, C.cat).filter(q => q.i !== c?.t && !(E.no[q.i] > abs) && !E.of.some(o => o.t === q.i)).map(q => [q, interes(C, q)]).filter(q => q[1].ok).map(([q, i]) => [q, q.fa / 100 + hash(abs, q.i) * .5 - (i.sitio === 'quita' ? .2 : 0)]).sort((a, b) => b[1] - a[1]); if (!L[0]) return;
  const q = L[0][0], o = base(C, q); E.of.push(o); correo(C, q, `Queremos hablar contigo`, `Buscamos piloto para ${q.n} y nos gusta cómo corres. El coche lo pones tú. Nosotros, el sueldo, dos patrocinadores y cuatro compañeros. La oferta vale tres semanas.`, 'c-escuderia'); if (hash(abs, 91) < .5) C.phone.due.push([abs, 'escu', { t: q.i }]);
}

// ---------- la negociación ----------
const DICE = {
  hola: ['Siéntate. Esto es lo que podemos ofrecerte.', 'Vamos al grano: tú pones el coche y las manos, y nosotros esto.', 'He visto tus carreras. Mira estos números y me dices.'], si: ['Hecho. Lo apunto.', 'De acuerdo, me parece justo.', 'Vale. Pero en la pista lo quiero ver.'], medio: ['Todo no puedo. Hasta aquí, sí.', 'Tengo a cuatro más a los que pagar. Me acerco un poco.', 'Partimos la diferencia y seguimos.'], no: ['Con eso pago a dos pilotos.', 'No hay caja para eso. Mira nuestras cuentas.', 'Te has equivocado de escudería.'],
  ultima: ['Es lo último que ofrezco. O firmas, o llamo al siguiente.', 'Hay otro piloto en el pasillo. Decide.'], farol: ['Está bien… algo más había guardado.', 'Qué mano tienes para esto. Subo un poco.'], adios: ['Se acabó la reunión. Suerte.', 'Así no quiero a nadie en mi taller.'], prisa: ['¿Y bien? El equipo sale en una hora.', 'No tengo toda la tarde.'], baja: ['Me gusta cómo piensas.', 'Eso ayuda a cuadrar las cuentas.'],
};
export const ARGUMENTOS = { resultados: ['Tus resultados', 'Le recuerdas cómo vas en la general'], coche: ['Tu coche', 'Lo pones tú, y vale lo que vale'], prestigio: ['Tu nombre', 'Con más prestigio, más marcas querrán estar'], otra: ['Tengo otra oferta', 'Puede ser verdad o un farol'] };
export class Trato {
  /** `o`: una de C.esc.of. */
  constructor(C, o) { const t = teamOf(C.world, o.t), q = interes(C, t), s = C0.absOf(C) * 101 + t.i * 7; Object.assign(this, { C, o, t, seed: s, k: 0, now: { ...o.m }, ask: { ...o.m }, max: 1.09 + clamp(q.v, 0, .4) * .45 + hash(s, 3) * .12 + (o.ren ? .05 : 0), duro: .8 + hash(t.i, 5) * .5, faroles: .25 + hash(t.i, 9) * .5, calm: Math.round(clamp(72 + q.v * 40 + hash(s, 9) * 14 - 15 * o.n, 25, 100)), last: '', end: '', used: {}, n: 0 }); o.n++; this.start = this.calm; this.pre = !!mio(C); this.hear('hola'); }
  rnd() { return hash(this.seed, 1000 + ++this.k * 17); }
  hear(k) { this.mood = k; this.line = DICE[k][Math.floor(this.rnd() * DICE[k].length)]; return k; }
  /** Lo que le cuestan unas condiciones a la escudería, con su primera oferta en 1. */
  worth(m) { const b = this.o.m; return .58 * m.pay / b.pay + .24 * m.part / b.part + .18 * m.bonus / b.bonus - m.lv * .06 - (m.years - b.years) * .015; }
  get greed() { return this.worth(this.ask) - this.worth(this.now); }
  get hint() { const g = this.max - this.worth(this.now); return !this.n ? '' : g > .13 ? 'Ha contestado enseguida: aún le queda margen.' : g > .045 ? 'Repasa la hoja de cuentas: le queda algo, no mucho.' : 'Cierra la carpeta despacio: está en su tope.'; }
  move(k, d) { const a = this.ask, was = a[k], b = this.o.m; if (this.end) return false; if (k === 'years') a.years = clamp(a.years + d, 1, 3); else if (k === 'lv') a.lv = clamp(a.lv + d, -1, 1); else if (k === 'part') a.part = +clamp(a.part + d * .1, .5, 2).toFixed(1); else { const s = Math.max(5, r5(b[k] * .1)); a[k] = clamp(a[k] + d * s, s, b[k] * 2.5); } return a[k] !== was; }
  lose(v) { this.calm = Math.round(clamp(this.calm - v * this.duro, 0, 100)); if (this.calm <= 0) this.quit(); return this.end; }
  quit() { this.end = 'roto'; this.hear('adios'); this.fuera(8); }
  fuera(n) { const E = this.C.esc; E.of = E.of.filter(q => q !== this.o); E.no[this.t.i] = C0.absOf(this.C) + n; }
  /** Propones lo que has puesto: 'si', 'medio', 'no', 'baja', 'farol', 'igual' o 'adios'. */
  propose() {
    if (this.end) return null; const g = this.greed, x = this.worth(this.ask), y = this.worth(this.now), take = f => { if (f >= 1) this.now = { ...this.ask }; else { for (const k of ['pay', 'bonus']) this.now[k] = r5(this.now[k] + (this.ask[k] - this.now[k]) * f); this.now.part = +(this.now.part + (this.ask.part - this.now.part) * f).toFixed(1); if (f > .5) { this.now.years = this.ask.years; this.now.lv = this.ask.lv; } else if (this.ask.lv > this.now.lv) this.now.lv = this.ask.lv; } this.ask = { ...this.now }; };
    if (g <= .002 && Object.keys(this.now).every(k => this.now[k] === this.ask[k])) return 'igual'; this.n++; if (g <= .002) { take(1); this.calm = Math.round(Math.min(100, this.calm + 6 - g * 60)); return this.hear('baja'); }
    if (this.last) { if (this.last === 'cierta') { this.quit(); return 'adios'; } this.last = ''; this.used.farol = true; this.max += .05; take(clamp((this.max - y) / g, 0, .8)); this.calm = Math.max(this.calm, 22); return this.hear('farol'); }
    const over = x - this.max; let r; if (over <= 0 && (g < .11 || this.rnd() < .5)) { take(1); r = 'si'; } else if (over <= .14) { take(clamp((Math.min(x, this.max) - y) / g, 0, 1) * .6); r = 'medio'; } else { r = 'no'; this.ask = { ...this.now }; }
    if (this.lose(4 + g * 75 + Math.max(0, over) * 70)) return 'adios'; this.hear(r); if (!this.used.farol && r !== 'si' && (this.calm < 38 || this.n > 6 || this.n > 3 && this.rnd() < .4)) { this.last = this.rnd() < this.faroles ? 'farol' : 'cierta'; this.hear('ultima'); } return r;
  }
  /** Un argumento, una vez cada uno. Si es verdad, abre la mano; si no, cansa. */
  argue(k) {
    if (this.end || this.used[k] || !ARGUMENTOS[k]) return null; this.used[k] = true; const C = this.C, v = valores(C, this.t.k).get(0), bar = exige(C.world, this.t); let good, text;
    if (k === 'resultados') { good = !!v.pts && v.res > bar; text = good ? `«${v.pos}.º de la general. Sí, eso ya lo he mirado dos veces».` : '«He visto la general. Esperaba que no sacaras el tema».'; } else if (k === 'coche') { good = v.car > Math.max(.45, bar); text = good ? '«Con ese coche me ahorras un disgusto cada domingo».' : '«Tengo pilotos con mejor coche que tú, y también lo ponen ellos».'; } else if (k === 'prestigio') { good = v.fam > Math.max(.3, bar - .15); text = good ? '«Es verdad: una marca me ha preguntado por ti».' : '«En mi pueblo tampoco me conocen a mí, y no presumo».'; }
    else { const real = C.esc.of.length > 1; good = real || this.rnd() < .45; text = real ? 'Se nota que es verdad. Deja el bolígrafo en la mesa.' : good ? 'Se lo ha creído. Mira la puerta y luego los papeles.' : '«En este mundillo nos llamamos todos. No tienes otra oferta».'; if (!good) this.lose(16); }
    if (this.end) return { good, text: this.line }; if (good) { this.max += .055; this.calm = Math.min(100, this.calm + 6); } else if (k !== 'otra') this.lose(8); if (!this.end) { this.mood = good ? 'baja' : 'no'; this.line = text; } return { good, text: this.line };
  }
  late() { if (this.end) return; if (this.last === 'cierta') return this.quit(); if (!this.lose(12)) this.hear('prisa'); }
  meta(m) { const n = ['Fáciles', 'Normales', 'Difíciles'][m.lv + 1]; return this.pre || quedan(this.C) < 5 ? `${n}. Te los dirán al empezar la temporada` : `${n}: ${trio(this.o.g, this.t.i).map(k => METAS[k].corto(metaPara(this.C, this.t, k, m.lv))).join(', ')}`; }
  sign() { if (this.end || !firma(this.C, this.o, this.now)) return false; this.end = 'firmado'; return true; }
  leave() { if (this.end) return; this.end = 'fuera'; this.fuera(3); }
  get time() { return this.last ? 12 : this.calm < 40 ? 16 : 24; }
}

// ---------- partidas guardadas ----------
export const nuevo = () => ({ c: null, of: [], pre: null, no: {}, hi: [], rot: 0, last: null, mer: null, ini: null });
const N = Number.isFinite, I = Number.isInteger, num = (v, a, b, d = a) => N(v) ? clamp(v, a, b) : d, txt = (v, n = 40) => typeof v === 'string' ? v.replace(/[<>&"]/g, '').slice(0, n) : '', logoOk = l => Array.isArray(l) && EMBLEMAS[l[0]] && PALETAS[l[1]] && FORMAS[l[2]] && CAMPOS[l[3]] !== undefined, terms = m => m && N(m.pay) && m.pay > 0 ? { pay: Math.round(num(m.pay, 5, 9000)), part: num(m.part, .5, 2, 1), bonus: Math.round(num(m.bonus, 5, 40000)), years: Math.round(num(m.years, 1, 3)), lv: Math.round(num(m.lv, -1, 1, 0)) } : null;
/** Lee las escuderías y tu contrato. Una partida de antes, o una que no cuadre, las estrena ahora, con los puntos de esta temporada ya contados. */
export function limpia(C, raw) {
  C.esc = null; if (!C.pilot || !C.world) return; C.esc = nuevo(); const W = C.world, X = W.esc, seen = new Set(), abs = C0.absOf(C);
  const ok = X && I(X.s) && Array.isArray(X.T) && 'PTX'.split('').every(k => X.T.filter(t => t?.k === k).length === CUANTAS[k]) && X.T.every(t => I(t.i) && t.i > 0 && !seen.has(t.i) && seen.add(t.i) && txt(t.n) && txt(t.j) && logoOk(t.l) && NATIONS.includes(t.na) && N(t.fa) && Array.isArray(t.m) && t.m.length <= PLAZAS && t.m.every(m => Array.isArray(m) && m.length === 5 && m.every(N)) && Array.isArray(t.ad) && t.ad.length === 2 && t.ad.every(a => Array.isArray(a) && N(a[1])));
  if (!ok) { delete W.esc; crea(C); } else { const dentro = new Set(), ps = new Map(W.ps.map(p => [p.i, p])); for (const t of W.esc.T) { t.n = txt(t.n); t.co = txt(t.co) || t.n; t.le = txt(t.le, 60); t.j = txt(t.j); t.y = Math.round(num(t.y, 1900, 2200, 1990)); t.fa = Math.round(num(t.fa, 0, 100)); t.e = Math.round(num(t.e, -1e6, 1e6, 0)); t.x = Math.round(num(t.x, 0, 1e5)); t.ti = Math.round(num(t.ti, 0, 999)); t.v = num(t.v, 0, 1e7); t.f = seen.has(t.f) ? t.f : 0; t.g = [0, 1, 2, 3].map(j => Math.round(num(t.g?.[j], 0, 1e7))); t.h = (Array.isArray(t.h) ? t.h : []).filter(h => Array.isArray(h) && h.length === 3 && h.every(I)).slice(0, 8); for (const a of t.ad) if (!BRANDS[a[0]] || a === t.ad[1] && a[0] === t.ad[0][0]) a[0] = marcaPara(C, t, t.i * 31 + abs); t.m = t.m.filter(m => (m[0] ? ps.get(m[0])?.k === t.k : raw.esc?.c?.t === t.i) && !dentro.has(m[0]) && dentro.add(m[0])); } }
  const E = raw.esc; if (ok && E && typeof E === 'object') {
    const c = E.c, t = c && teamOf(W, c.t), m = t?.m.find(yo); if (m && t.k === C.cat && terms(c)) { const q = terms({ ...c, years: 1 }), z = []; for (const s of Array.isArray(c.z) ? c.z : []) if (ZONES[s] && !z.includes(s) && !C.deals.some(d => d.zone === s)) z.push(s); C.esc.c = { t: t.i, d: num(c.d, 0, 1e7, abs), u: Math.round(num(c.u, 1, 9999, C.season)), pay: q.pay, part: q.part, bonus: q.bonus, gk: trio(c.gk, t.i), lv: q.lv, g: (L => L.length ? L : null)([c.g].flat().filter(g => g && Object.hasOwn(METAS, g.k) && N(g.n)).slice(0, 3).map(g => ({ k: g.k, n: Math.round(num(g.n, 1, 99999)) }))) /* un contrato de antes acaba el año con su único objetivo */, sat: Math.round(num(c.sat, 0, 100, 60)), amb: Math.round(num(c.amb, 0, 100, 55)), te: Array.isArray(c.te) && N(c.te[0]) ? [num(c.te[0], 0, 1e7), ...c.te.slice(1).filter(k => /^[a-z]{3,8}$/.test(k))].slice(0, 5) : [abs], z: z.slice(0, 2), v: !!c.v, ...(typeof c.mono === 'boolean' ? { mono: c.mono } : {}), enc: ENCARGOS[c.enc?.k] && [c.enc.n, c.enc.abs, c.enc.v].every(N) && (c.enc.k !== 'delante' || quien(W, c.enc.n)) ? { k: c.enc.k, n: Math.round(num(c.enc.n, 1, 1e7)), abs: num(c.enc.abs, 0, 1e7), v: Math.round(num(c.enc.v, 0, 5000)) } : null, esp: Array.isArray(c.esp) && c.esp.length === 2 && c.esp.every(N) ? [num(c.esp[0], 0, 1e7), Math.round(num(c.esp[1], 1, 20))] : null, got: Math.round(num(c.got, 0, 1e9)) }; while (C.esc.c.z.length < 2) C.esc.c.z.push(sitioLibre(C)); m[2] = C.esc.c.u; m[3] = q.pay; sinRepetir(C, t); } else if (m) t.m = t.m.filter(q => q !== m);
    const of = (o, k) => o && teamOf(W, o.t)?.k === C.cat && terms(o.m) ? { t: o.t, g: trio(o.g, o.t), m: terms(o.m), ...(k ? { w: num(o.w, 0, 1e7), ren: !!o.ren, n: Math.round(num(o.n, 0, 9)) } : {}) } : null; C.esc.of = (Array.isArray(E.of) ? E.of : []).map(o => of(o, 1)).filter(Boolean).slice(0, 3); C.esc.pre = C.esc.c ? of(E.pre) : null; { const I3 = Array.isArray(E.ini) && !C.esc.c ? E.ini.map(o => of(o, 1)).filter(Boolean) : []; C.esc.ini = I3.length === 3 ? I3 : null; } for (const k in E.no || {}) if (teamOf(W, +k) && N(E.no[k])) C.esc.no[k] = E.no[k];
    C.esc.hi = (Array.isArray(E.hi) ? E.hi : []).filter(h => h && I(h.i) && logoOk(h.l) && M.catOf(h.k)).slice(0, 12).map(h => ({ i: h.i, n: txt(h.n), l: h.l.slice(0, 4), k: h.k, a: num(h.a, 0, 9999), b: num(h.b, 0, 9999), got: Math.round(num(h.got, 0, 1e9)), bien: !!h.bien })); C.esc.rot = num(E.rot, 0, 1e7); const q = E.last; if (q && logoOk(q.l) && M.catOf(q.k) && ['s', 'pos', 'of', 'pts', 'mine', 'in', 'ben', 'bote', 'rep'].every(k => N(q[k]))) C.esc.last = { ...Object.fromEntries(['s', 'pos', 'of', 'pts', 'mine', 'in', 'ben', 'bote', 'rep'].map(k => [k, q[k]])), n: txt(q.n), l: q.l.slice(0, 4), k: q.k, meta: q.meta && N(q.meta.bonus) ? { L: (Array.isArray(q.meta.L) ? q.meta.L : [[q.meta.text, q.meta.ok]]).filter(Array.isArray).slice(0, 3).map(e => [txt(e[0], 90), !!e[1]]), bonus: Array.isArray(q.meta.L) || q.meta.ok ? q.meta.bonus : 0 } : null };
    if (E.mer && I(E.mer.s) && Array.isArray(E.mer.L)) C.esc.mer = { s: E.mer.s, L: E.mer.L.filter(f => Array.isArray(f) && f.length === 3 && f.every(I)).slice(0, 12) };
  }
  if (ok && W.esc.rep !== 1) reordena(C); sincroniza(W);
}
/** Al crear el piloto. */
export function estrena(C) { C.esc = nuevo(); crea(C); }
