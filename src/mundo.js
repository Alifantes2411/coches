// El mundo de los pilotos: más de cien, creados al azar, con su edad, su carácter y su coche. Entrenan, ganan dinero, mejoran el coche, se retiran y dejan sitio a los jóvenes.
// La clasificación funciona como la del tenis: suman los puntos de las últimas 48 semanas y los de hace un año caducan. Sin dependencias gráficas.
import { CARS, TRACKS, buildRating, engineSpec, partIds, partSet } from '../engine/index.ts';
import * as PARTS from './parts.js';
import { NATIONS, firstNames, lastNames } from './drivers.js';
import { LOOK, stockLook } from './aspecto.js';
export const YEAR = 48, PEOPLE = 143, FIELD = 16; // semanas por temporada, pilotos además de ti e inscritos en cada prueba
// ---------- categorías, por los CV del coche ----------
export const CLASSES = [{ id: 'P', name: 'Promoción', max: 130, win: 250 }, { id: 'T', name: 'Turismos', max: 190, win: 500 }, { id: 'X', name: 'Élite', max: Infinity, win: 1000 }];
export const classOf = hp => CLASSES.find(c => hp <= c.max), classText = c => { const i = CLASSES.indexOf(c); return `${c.name}, ${i ? c.max === Infinity ? `más de ${CLASSES[i - 1].max}` : `de ${CLASSES[i - 1].max + 1} a ${c.max}` : `hasta ${c.max}`} CV`; };
/** Puntos y dinero por puesto en una prueba puntuable: 16 inscritos, dos semifinales de 8 y una final. */
const SHARE = [1, .65, .45, .36, .28, .22, .17, .13, .09, .09, .07, .07, .05, .05, .04, .04], PURSE = { P: 1200, T: 2600, X: 6500 };
export const pointsFor = (cls, place) => Math.round(CLASSES.find(c => c.id === cls).win * (SHARE[place - 1] || 0)), purseFor = (cls, place) => Math.round(PURSE[cls] * (SHARE[place - 1] || 0) / 10) * 10;
// ---------- carácter: cambia de verdad cómo conducen los rivales (race.js) ----------
/** near: a qué distancia se pega y ataca; room: hueco que deja al adelantar; late: apura la frenada; err: fallos; wet: ritmo con agua; block: cierra la puerta; nerve: lo que pierde con alguien detrás; form: cuánto varía de un día a otro */
export const TEMPERS = {
  agresivo: { name: 'Agresivo', note: 'Se pega, frena tarde y busca hueco donde no lo hay.', near: .72, room: .88, late: 1.10, err: 1.5, wet: .97, block: .5, nerve: 0, form: 7 },
  fino: { name: 'Fino', note: 'Conduce suave y deja sitio. Con lluvia es de los mejores.', near: 1.15, room: 1.08, late: .96, err: .5, wet: 1.06, block: 0, nerve: .01, form: 5 },
  constante: { name: 'Constante', note: 'Nunca falla y nunca sorprende. Todas las vueltas iguales.', near: 1.05, room: 1, late: .98, err: .25, wet: 1, block: .2, nerve: 0, form: 2.5 },
  temerario: { name: 'Temerario', note: 'Rapidísimo hasta que se sale. O gana o acaba fuera.', near: .80, room: .92, late: 1.14, err: 2.6, wet: .92, block: .2, nerve: 0, form: 12 },
  defensivo: { name: 'Defensivo', note: 'Pasarle cuesta mucho: tapa el interior en cada recta.', near: 1.1, room: 1, late: 1, err: .8, wet: 1, block: 1, nerve: 0, form: 5 },
  nervioso: { name: 'Nervioso', note: 'Solo va muy rápido. Con alguien detrás empieza a fallar.', near: 1.05, room: 1.05, late: 1.02, err: 1.1, wet: .96, block: 0, nerve: .035, form: 9 },
  calculador: { name: 'Calculador', note: 'Espera a que fallen los demás y ataca al final.', near: 1.2, room: 1, late: 1.02, err: .4, wet: 1.02, block: .4, nerve: 0, form: 4 },
};
const KINDS = Object.keys(TEMPERS);
/** Nombre corto de un circuito para las noticias. */
export const placeOf = id => TRACKS[id].name.replace(/^Tramo del? (la )?/, '');
// ---------- coches de los pilotos: siete escalones de piezas, sin pasar de lo que aguanta cada motor ----------
const STEPS = [[], [['airFilter', 'AirFilter_Sport'], ['exhaust', 'Exhaust_Sport']], [['ecu', 'ECU_Remap_Stage1'], ['tyres', 'Tire_Sport_Street']], [['suspension', 'Susp_Street_Lowering'], ['brakes', 'Brakes_Sport_Slotted'], ['weight', 'Weight_Reduction_Stage1']], [['turbo', 'Turbo_Kit_LowBoost'], ['differential', 'Diff_Helical_Torsen']], [['exhaust', 'Exhaust_Titanium'], ['weight', 'Weight_Reduction_Stage2'], ['suspension', 'Susp_Coilover_Track'], ['tyres', 'Tire_SemiSlick_Track']], [['ecu', 'ECU_Standalone_Stage2'], ['turbo', 'Turbo_Kit_HighBoost'], ['brakes', 'Brakes_BigBrake_4Piston'], ['weight', 'Weight_Reduction_Stage3']]];
export const GAINS = ['', 'estrena filtro y escape deportivos', 'reprograma el motor y monta gomas deportivas', 'baja el coche y mejora los frenos', 'monta un turbo', 'aligera el coche y monta gomas semi-slick', 'monta su coche definitivo'];
const PRICE = [0, 440, 680, 960, 3150, 4100, 7500], ladders = {}; export const TOP = STEPS.length - 1;
let LIMIT = () => 200, WORTH = () => 3000; /** Límite de CV y precio de cada coche: los da la tienda (carrera.js). */ export const setShop = (limit, worth) => { LIMIT = limit; WORTH = worth; };
const hpOf = (m, b) => Math.round(engineSpec(CARS[m], partSet(partIds(CARS[m], b))).hp);
/** Montajes de un modelo, del de serie al más preparado: [{build, hp, pr}] */
export function ladder(m) { return ladders[m] ||= (() => { let b; return STEPS.map(L => { for (const [s, p] of L) { if (!PARTS.choices(m, b, s).list.includes(p)) continue; const n = PARTS.withPart(m, b, s, p); if (hpOf(m, n) <= LIMIT(m)) b = n; } return { build: b, hp: hpOf(m, b), pr: buildRating(CARS[m], b) }; }); })(); }
export const carOf = p => ladder(p.m)[p.v];
export const tierOf = p => classOf(carOf(p).hp).id;
/** Aspecto del coche de un piloto: siempre el suyo, y más vistoso cuanto más ha mejorado. */
export function lookFor(p) {
  const L = stockLook(), r = seq(p.i * 7919 + 13), pick = (k, a = 0) => { const K = LOOK[k].list; return K[a + Math.floor(r() * (K.length - a))].id; }, tone = ['#f4f4f0', '#111315', '#e02d1b', '#ffc73a', '#1a4fa8', '#0f7a3c', '#e8640c']; L.num = 1 + (p.i * 37) % 99; const w = pick('wrap', 1), d = pick('design', 1), c1 = tone[Math.floor(r() * 7)], c2 = tone[Math.floor(r() * 7)], s = pick('spoiler', 1), f = pick('front', 1), k = pick('skirts', 1), h = pick('hood', 1), t = pick('tips', 1);
  if (p.v > 0) L.design = d; if (p.v > 1) Object.assign(L, { wrap: w, c1, c2: c2 === c1 ? '#111315' : c2 }); if (p.v > 2) Object.assign(L, { front: f, spoiler: s, calipers: 'rojo' }); if (p.v > 3) Object.assign(L, { skirts: k, hood: h, tips: t }); if (p.v > 4) L.arches = 'anchas'; return L;
}
// ---------- azar repetible: el mundo entero sale de un número y se puede guardar y seguir ----------
function seq(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dice = W => { W.seed = (Math.imul(W.seed, 1103515245) + 12345) >>> 0; return seq(W.seed); }, bell = r => (r() + r() + r() + r() - 2) * 1.0; // de -2 a 2, casi siempre cerca de 0
const PAINTS = ['#b0060d', '#08090b', '#eceded', '#9ea4aa', '#3d4248', '#1a4fa8', '#4f9fd0', '#0f5a34', '#e0b008', '#d9560c', '#5b1f6e', '#0b6b73'], CHEAP = ['c3', 'p206', 'fiesta', 'ibiza', 'clio', 'polo', 'punto', 'corsa'], FAST = ['punto', 'corsa', 'mini', 'delta'];
export const nameOf = p => `${p.f} ${p.l}`, shortOf = p => `${p.f[0]}. ${p.l}`;
/** Piloto nuevo. `young`: chaval que empieza con un coche de serie. */
function born(W, r, young) {
  const n = NATIONS[r() < .22 ? 0 : Math.floor(r() * NATIONS.length)]; let f, l, k = 0; do { f = firstNames(n)[Math.floor(r() * firstNames(n).length)]; l = lastNames(n)[Math.floor(r() * lastNames(n).length)]; } while (W.ps.some(p => p.l === l && (p.f === f || k < 12)) && ++k < 40);
  const a = young ? 16 + Math.floor(r() * 3) : 18 + Math.floor(r() * 20), top = 45 + r() * 50, s = young ? 18 + r() * 24 : Math.max(15, top - Math.max(0, 25 - a) * (1.2 + r() * 2.2) - r() * 6), lv = young ? 0 : Math.max(0, Math.min(TOP, Math.floor((s - 26) / 11 + r() * 2 - .6))), fast = !young && lv > 3 && r() < .72;
  return { i: W.next++, f, l, n, a, s: +s.toFixed(1), g: Math.round(Math.max(top, s)), t: KINDS[Math.floor(r() * KINDS.length)], m: fast ? FAST[Math.floor(r() ** .8 * FAST.length)] : CHEAP[Math.floor(r() * CHEAP.length)], c: PAINTS[Math.floor(r() * PAINTS.length)], v: lv, e: Math.round(300 + r() * 1800), w: 0, r: [], o: 0 };
}
// ---------- calendario: una prueba puntuable cada dos semanas ----------
const VENUES = ['autodromo', 'sierra', 'costa', 'alcaniz', 'roja', 'riglos', 'bosque', 'puerto'], SKY = { roja: ['viento', 'despejado'], bosque: ['lluvia', 'despejado'], puerto: ['cambiante', 'despejado'] };
/** Prueba puntuable de una semana absoluta, o nada si esa semana no hay. */
export function eventOf(abs) { if (abs % 2) return null; const n = abs / 2, k = n % 24, season = Math.floor(abs / YEAR), v = VENUES[(k * 3 + Math.floor(k / 8)) % VENUES.length], S = SKY[v] || ['despejado', 'despejado', 'despejado', 'lluvia'], weather = S[(k * 5 + season) % S.length]; return { abs, n: k + 1, track: v, weather }; }
/** Carreras sueltas de una semana, sin puntos: [{id, track, weather, cls, laps}] */
export function looseOf(abs) { const r = seq(abs * 2654435761 + 77), out = [], T = [...VENUES]; for (let i = 0; i < 3; i++) { const track = T.splice(Math.floor(r() * T.length), 1)[0], S = SKY[track] || ['despejado', 'despejado', 'lluvia']; out.push({ id: `s${abs}-${i}`, track, weather: S[Math.floor(r() * S.length)], cup: Math.floor(r() * LOOSE.length) }); } return out; }
export const LOOSE = ['Carrera de los Talleres', 'Nocturna del Polígono', 'Premio del Ayuntamiento', 'Carrera de la Vendimia', 'Desafío de Fin de Semana', 'Trofeo de la Peña Motor', 'Carrera Benéfica', 'Memorial Paco Lahoz'];
// ---------- clasificación ----------
/** Puntos que siguen valiendo en la semana `abs`: los de las últimas 48. */
export const sumOf = (r, abs) => r.reduce((n, [w, p]) => w > abs - YEAR && w <= abs ? n + p : n, 0);
/** Puntos que caducan al pasar a la semana `abs`. */
export const fading = (r, abs) => r.reduce((n, [w, p]) => w === abs - YEAR ? n + p : n, 0);
/** Tabla entera ordenada: [{p, pts, pos}]. `me`: tu fila {i: 0, r, …}. */
export function ranking(W, abs, me) { const L = W.ps.map(p => ({ p, pts: sumOf(p.r, abs) })); if (me) L.push({ p: me, pts: sumOf(me.r, abs) }); L.sort((a, b) => b.pts - a.pts || (b.p.s || 0) - (a.p.s || 0) || a.p.i - b.p.i); if (me) { const k = L.findIndex(q => !q.p.i); if (!L[k].pts) L.push(L.splice(k, 1)[0]); } L.forEach((q, i) => { q.pos = i + 1; }); return L; }
const say = (W, abs, k, t, x, img, who) => { W.news.unshift({ w: abs, k, t, x, img, ...(who ? { who } : {}) }); W.news.length = Math.min(W.news.length, 40); };
export const report = say;
// ---------- resultados simulados de las carreras que no corres ----------
const power = (p, r, wet) => p.s * .55 + (carOf(p).pr - 280) * .16 + bell(r) * TEMPERS[p.t].form * 1.25 + (wet ? (TEMPERS[p.t].wet - 1) * 120 : 0) - (r() < .035 * TEMPERS[p.t].err ? 30 : 0);
/** Orden de llegada de unos pilotos. */
export const simulate = (W, L, wet, r = dice(W)) => L.map(p => [p, power(p, r, wet)]).sort((a, b) => b[1] - a[1]).map(q => q[0]);
/** Inscritos en una prueba: los mejores casi siempre van; los demás, a suertes. Repartidos en dos semifinales. */
export function entrants(W, abs, cls, n = FIELD) { const r = seq(abs * 31 + cls.charCodeAt(0) * 977 + 5), L = W.ps.filter(p => tierOf(p) === cls).map(p => [p, sumOf(p.r, abs) / CLASSES.find(c => c.id === cls).win * .5 + r() * 2.1]).sort((a, b) => b[1] - a[1]).slice(0, n).map(q => q[0]); return L; }
/** Reparto en dos semifinales como en el tenis: los cabezas de serie, separados. */
export const heats = L => [L.filter((_, i) => i % 4 === 0 || i % 4 === 3), L.filter((_, i) => i % 4 === 1 || i % 4 === 2)];
const wetOf = w => ['lluvia', 'tormenta', 'cambiante'].includes(w);
/** Reparte puntos y dinero. `order`: los 16 (o menos) por puesto; 0 eres tú y no se toca aquí. */
function award(W, abs, cls, order, ev) { order.forEach((p, i) => { if (!p) return; const pts = pointsFor(cls, i + 1); if (pts) p.r.push([abs, pts]); p.e += purseFor(cls, i + 1); if (!i) p.w++; p.s = Math.min(99, p.s + (i < 4 ? .25 : .1)); }); }
/** Prueba entera sin ti: semifinales y final. Devuelve el orden final. */
export function playOut(W, ev, cls, L = entrants(W, ev.abs, cls)) { const wet = wetOf(ev.weather), [A, B] = heats(L).map(H => simulate(W, H, wet)), F = simulate(W, [...A.slice(0, 4), ...B.slice(0, 4)], wet), out = []; for (let i = 4; i < 8; i++) out.push(...[A[i], B[i]].filter(Boolean)); const order = [...F, ...out]; award(W, ev.abs, cls, order, ev); return order; }
/** Cierra una prueba en la que has corrido. `mine` y `other`: orden de tu semifinal y de la otra; `final`: orden de la final. En las tres, 0 eres tú. Devuelve tu puesto. */
export function closeEvent(W, ev, cls, mine, other, final) { const out = [], F = final || simulate(W, [...mine.slice(0, 4), ...other.slice(0, 4)].filter(Boolean), wetOf(ev.weather)); for (let i = 4; i < 8; i++) for (const q of [mine[i], other[i]]) if (q !== undefined) out.push(q); const order = [...F, ...out]; award(W, ev.abs, cls, order, ev); W.done = ev.abs; W.did = cls; return { order, place: order.indexOf(0) + 1 }; }
// ---------- el paso del tiempo ----------
const WINS = [(n, c, t) => [`${n} gana en ${t}`, `Se lleva la prueba de ${c} tras dominar la final.`], (n, c, t) => [`Victoria de ${n}`, `Remata en ${t} y suma los puntos grandes de ${c}.`], (n, c, t) => [`${n} no perdona`, `Primero en la final de ${c} en ${t}.`]];
/** Una semana de vida de todos. `abs`: la semana que termina; `quiet`: sin noticias (al crear el mundo). */
export function live(W, abs, quiet) {
  const r = dice(W), tell = (...a) => quiet || say(W, abs, ...a), ev = eventOf(abs), pre = ranking(W, abs); pre.forEach(q => { q.p.o = q.pos; });
  if (ev) for (const c of CLASSES) { if (W.done === ev.abs && W.did === c.id) continue; const [p, q] = playOut(W, ev, c.id); if (!p) continue; const [t, x] = WINS[Math.floor(r() * WINS.length)](nameOf(p), c.name, placeOf(ev.track)); if (c.id !== 'P' || r() < .5) tell('gp', t, `${x}${q ? ` ${nameOf(q)} acaba segundo.` : ''}`, r() < .5 ? 'car' : 'pista:' + ev.track, p.i); }
  const best = new Set(ranking(W, abs).slice(0, 40).map(q => q.p.i)); let told = 0;
  for (const p of W.ps) {
    p.s = +Math.max(10, Math.min(p.g, p.s + (p.a < 24 ? .16 : p.a < 31 ? .07 : p.a < 35 ? .01 : -.05) * (.4 + r() * 1.2))).toFixed(2); p.e += Math.round(40 + p.s * 2.2 + (best.has(p.i) ? 120 : 0)); p.r = p.r.filter(q => q[0] > abs + 1 - YEAR);
    if (p.v < TOP && p.e > PRICE[p.v + 1] * 1.5 && r() < .045) { const was = tierOf(p); p.e -= PRICE[p.v + 1]; p.v++; const now = tierOf(p); if (now !== was) tell('sube', `${nameOf(p)} sube a ${CLASSES.find(c => c.id === now).name}`, `Su ${CARS[p.m].name} llega a ${carOf(p).hp} CV con la última mejora. Ahora le esperan rivales más fuertes.`, 'car', p.i); else if (best.has(p.i) && told++ < 1 && r() < .5) tell('pieza', `${nameOf(p)} mejora su coche`, `${CARS[p.m].name}: ${GAINS[p.v]}. Ya tiene ${carOf(p).hp} CV.`, 'car', p.i); }
    else if (p.v >= 5 && p.s > 58 && !['delta', 'mini'].includes(p.m) && r() < .05) { const m = p.s > 74 ? 'delta' : 'mini', cost = WORTH(m) - WORTH(p.m) * .6; if (p.e > cost * .35) { const old = CARS[p.m].name; p.e = Math.max(200, p.e - Math.round(cost * .35)); p.m = m; p.v = 2; tell('coche', `${nameOf(p)} cambia de coche`, `Deja su ${old} y ficha un ${CARS[m].name} con ayuda de su patrocinador.`, 'car', p.i); } }
  }
  if (abs % 6 === 3) fresh(W, r, abs, tell); // cada mes y medio asoma alguien nuevo
  if ((abs + 1) % YEAR === 0) { for (const p of [...W.ps]) { p.a++; if (p.a > 41 || p.a > 35 && r() < (p.a - 34) * .07) { retire(W, p, abs, tell, best.has(p.i)); fresh(W, r, abs, tell, true); } } }
  const first = ['tu', 'copa', 'gp', 'coche', 'sube', 'joven', 'pieza', 'adios'], mine = W.news.filter(n => n.w === abs).sort((a, b) => first.indexOf(a.k) - first.indexOf(b.k)); W.news = [...mine, ...W.news.filter(n => n.w !== abs)]; return W; // lo más sonado de la semana, arriba
}
function retire(W, p, abs, tell, known) { W.ps.splice(W.ps.indexOf(p), 1); if (known || p.w > 2) tell('adios', `${nameOf(p)} se retira`, `Lo deja a los ${p.a} años${p.w ? ` con ${p.w} ${p.w === 1 ? 'victoria' : 'victorias'}` : ''}.`, 'pista:' + VENUES[p.i % VENUES.length]); }
/** Entra un chaval con su primer coche. Si no hay hueco, le deja el sitio el veterano con menos puntos. */
function fresh(W, r, abs, tell, silent) { const p = born(W, r, true); if (W.ps.length >= PEOPLE) { const old = [...W.ps].filter(q => q.a > 27).sort((a, b) => sumOf(a.r, abs) - sumOf(b.r, abs) || a.s - b.s)[0]; if (old) W.ps.splice(W.ps.indexOf(old), 1); } W.ps.push(p); if (!silent) tell('joven', `Debuta ${nameOf(p)}, de ${p.a} años`, `Empieza con un ${CARS[p.m].name} de serie. ${p.g > 80 ? 'Quien lo ha visto rodar habla de un talento enorme.' : `Dicen que es ${TEMPERS[p.t].name.toLowerCase()}.`}`, 'car', p.i); }
/** Mundo nuevo con un año ya corrido, para que la clasificación empiece llena. Acaba justo antes de la semana `abs`. */
export function newWorld(seed = Math.floor(Math.random() * 4e9), abs = YEAR) { const W = { seed: seed >>> 0 || 1, next: 1, ps: [], news: [], done: -1, did: '' }, r = dice(W); while (W.ps.length < PEOPLE) W.ps.push(born(W, r, r() < .12)); for (let w = abs - YEAR; w < abs; w++) live(W, w, w < abs - 3); return W; }
/** Guardado de otra sesión: si algo no cuadra, se empieza un mundo nuevo. */
export function cleanWorld(W, abs) { const n = Number.isFinite; if (!W || !Array.isArray(W.ps) || W.ps.length < 60 || !n(W.seed) || !n(W.next) || !W.ps.every(p => n(p.i) && typeof p.f === 'string' && typeof p.l === 'string' && NATIONS.includes(p.n) && CARS[p.m] && TEMPERS[p.t] && p.v >= 0 && p.v <= TOP && n(p.s) && n(p.e) && Array.isArray(p.r))) return newWorld(undefined, abs); W.news = Array.isArray(W.news) ? W.news.filter(q => typeof q?.t === 'string').slice(0, 40) : []; return W; }
/** Rivales para una carrera suelta o una copa: de tu categoría y con un coche parecido al tuyo. */
export function opponents(W, abs, cls, pr, n = 7) { const r = seq(abs * 97 + pr | 0), L = W.ps.filter(p => tierOf(p) === cls).map(p => [p, Math.abs(carOf(p).pr - pr) + r() * 24]).sort((a, b) => a[1] - b[1]).slice(0, n).map(q => q[0]); return L; }
/** Con qué manos sale a la pista: parte del agarre que usa, según lo bueno que es, su día y la dificultad. */
export function handsOf(p, level, rnd = Math.random) { const T = TEMPERS[p.t], day = (rnd() + rnd() - 1) * T.form * .0022; return { k: Math.max(.5, Math.min(.955, { easy: .56, normal: .72, hard: .80 }[level] + p.s / 100 * { easy: .16, normal: .19, hard: .155 }[level] + day)), temper: T }; }
