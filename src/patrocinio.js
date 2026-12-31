// Los patrocinadores del modo carrera: marcas con su carácter, la negociación por turnos y el contrato, con su objetivo y lo contentas que están contigo. Sin dependencias gráficas.
import * as M from './mundo.js'; import * as C0 from './carrera.js'; import { FAME } from './fama.js'; import { stockLook, styleOf } from './aspecto.js'; import { perk } from './plantilla.js'; import { worth } from './personal.js'; import { BRANDS, MAX, NAMES, SPOTS, ZONES, adsOf, freeSpot, plays } from './patros.js'; import { LOGOS } from './logos.js'; import * as ESC from './escuderias.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, r5 = v => Math.max(0, Math.round(v / 5) * 5), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
export { BRANDS, NAMES, SPOTS, ZONES, plays }; export const WEEKS = [8, 12, 16];
const RATE = { P: 1, T: 1.55, X: 2.1 }, SHARE = [1, 1, .7, .54, .42, .33, .27, .23]; // cuanto más alta la categoría, más pagan; y cuantas más pegatinas llevas ya, menos paga la siguiente marca
export const shareOf = n => SHARE[Math.min(n, SHARE.length - 1)];

// ---------- cuántos caben ----------
/** Lo que hace falta para el tercer hueco, el cuarto…: [prestigio, fama]. Los dos primeros están desde el principio. */
export const STEPS = [[14, 8], [26, 14], [38, 22], [50, 32], [62, 45], [74, 60]];
/** Prestigio del equipo, de 0 a 100: el mismo que miran los que buscan trabajo. */
export const prestige = C => C.world && C.pilot ? worth(C).v : 0;
/** Cuántos patrocinadores puedes tener a la vez, de 2 a 8. */
export function capOf(C) { const w = prestige(C); let n = 2; for (const [p, f] of STEPS) { if (w < p || C.fame < f) break; n++; } return n; }
/** Lo que falta para el siguiente hueco, o null si ya están todos: {prestige, fame, n}. */
export function nextSlot(C, n = capOf(C)) { const q = STEPS[n - 2]; return q ? { prestige: q[0], fame: q[1], n: n + 1 } : null; }

// ---------- lo que se ve en el coche ----------
/** Mueve la pegatina de `name` al sitio de al lado (`d`); si ya hay otra allí, se cambian. */
export function shift(C, name, d) { const own = ESC.pegas(C).findIndex(e => e.name === name); if (own >= 0 && !C.deals.some(e => e.name === name)) return ESC.mueve(C, own, d); const q = C.deals.find(e => e.name === name); if (!q) return false; const z = SPOTS[(SPOTS.indexOf(q.zone) + d + SPOTS.length) % SPOTS.length], was = q.zone; ESC.cambiaSitio(C, z, was); q.zone = z; return true; }
/** Viste el coche con el vinilo de un patrocinador, o con el tuyo si `name` está vacío. */
export function wear(C, name) { if (name === ESC.VINILO) return ESC.vinilo(C, true); if (name && !C.deals.some(d => d.name === name)) return false; C.livery = name || ''; ESC.vinilo(C, false); return true; }
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/** El vinilo de una marca: el dibujo y los colores los pone ella. */
export function liveryOf(name) { const { bg, ink, ac } = LOGOS[name], light = parseInt(bg.slice(3, 5), 16) > 150; return { wrap: BRANDS[name].wrap, fondo: bg, c1: ac, c2: ink, c3: mix(bg, light ? '#101418' : '#ffffff', light ? .55 : .28), c4: ink }; }
/** El aspecto de un coche tuyo tal como corre: con las pegatinas de tus patrocinadores y, si lo has elegido, el vinilo de uno. `own`: con tu vinilo, para verlo en el taller. */
export function dress(C, L, own) { const t = ESC.mia(C), ads = [adsOf([...(C.deals || []), ...ESC.pegas(C)]), t && `escudo:${ESC.clave(t.l)}`].filter(Boolean).join('|'), col = !own && !C.livery && ESC.mio(C)?.v && ESC.colores(ESC.mia(C).l); if (!ads) return L?.ads ? { ...L, ads: undefined } : L; const out = { ...(L || stockLook()), ads }; if (col) { Object.assign(out, { wrap: out.wrap && out.wrap !== 'nada' ? out.wrap : ESC.DIBUJO, fondo: col.fondo, c1: col.segundo, c2: col.detalle, c3: col.tinta, c4: col.detalle }); if (out.kit === 'color') { out.kit = 'propio'; out.ck = col.fondo; } } if (C.livery && !own) { Object.assign(out, liveryOf(C.livery)); if (out.kit === 'color') { out.kit = 'propio'; out.ck = out.fondo; } } return out; }

// ---------- objetivos ----------
/** Lo que pide cada uno. `text(n)`: cómo se dice; `top`: es un máximo que no hay que pasar; `now`: se mira en el momento en vez de ir sumando. */
export const GOALS = {
  ganar: { name: 'Victorias', text: n => `Ganar ${many(n, 'carrera', 'carreras')} de torneo` }, podio: { name: 'Podios', text: n => `Acabar ${many(n, 'carrera', 'carreras')} de torneo en el podio` }, mitad: { name: 'Acabar bien', text: n => `Acabar ${many(n, 'torneo', 'torneos')} entre los seis primeros` },
  puntos: { name: 'Puntos', text: n => `Sumar ${many(n, 'punto', 'puntos')} en los torneos` }, pasar: { name: 'Adelantamientos', text: n => `Hacer ${many(n, 'adelantamiento', 'adelantamientos')} en los torneos` }, limpio: { name: 'Correr limpio', top: true, text: n => `No pasar de ${many(n, 'golpe', 'golpes')} en los torneos` },
  fama: { name: 'Fama', now: C => Math.round(C.fame), text: n => `Llegar a ${n} de fama` }, subir: { name: 'Clasificación', now: C => C0.myRank(C).pos, down: true, text: n => `Estar entre los ${n} primeros de tu categoría al acabar` }, actos: { name: 'Actos', text: n => `Hacer ${many(n, 'acto', 'actos')} con aficionados o con la marca` },
};
const recent = C => C.pts.slice(-6), meanPlace = C => { const L = recent(C); return L.length ? L.reduce((n, q) => n + q[3], 0) / L.length : 7.5; };
/** Cuánto hay que hacer. `lv`: -1, más fácil; 0, normal; 1, más difícil. Sale de cómo te ha ido en los últimos torneos y de los que caben en el contrato. */
export function goalFor(C, k, weeks, lv = 0) {
  const abs = C0.absOf(C); let T = 0; for (let i = 0; i < weeks; i++) if (M.eventOf(abs + i, C.cat)) T++; T = Math.max(1, T - 1); const p = meanPlace(C), f = [.72, 1, 1.35][lv + 1], R = T * 3, up = (v, min = 1) => Math.max(min, Math.round(v * f)), L = recent(C), pts = L.length ? L.reduce((n, q) => n + q[1], 0) / L.length : 4;
  return { ganar: () => Math.min(R, up(R * clamp((6 - p) / 8, .08, .55))), podio: () => Math.min(R, up(R * clamp((10 - p) / 11, .15, .85))), mitad: () => Math.min(T, up(T * clamp((13 - p) / 11, .4, .9))), puntos: () => up(T * Math.max(3, pts), 3), pasar: () => up(R * 1.6, 3), limpio: () => Math.max(1, Math.round(R * 1.5 / f)), fama: () => Math.min(100, Math.round(C.fame + up(1.2 + T * .9 * (1 - C.fame / 110), 1))), subir: () => { const q = C0.myRank(C).pos || 100; return Math.max(1, Math.round(q * (1 - .045 * T * f)) - 1); }, actos: () => up(weeks / 5, 1) }[k]();
}
/** Cómo va el objetivo de un contrato: {now, n, done, bad, part}. `done`: ya está conseguido; `bad`: ya no se puede. */
export function progress(C, d) { if (!d.goal) return null; const G = GOALS[d.goal.k], n = d.goal.n, now = G.now ? G.now(C) : d.at, done = G.down ? now <= n : G.top ? false : now >= n; return { now, n, done, bad: !!G.top && now > n, ok: G.top ? now <= n : done, part: G.top ? clamp(now / n) : G.down ? clamp(1 - (now - n) / Math.max(10, n)) : clamp(now / n) }; }

// ---------- contratos ----------
const moodOf = s => s >= 80 ? ['Encantados', '#6fdf92'] : s >= 55 ? ['Contentos', '#b9d95a'] : s >= 30 ? ['Con dudas', '#ffc73a'] : ['A punto de irse', '#ff5a3e'];
export const mood = d => moodOf(d.sat);
/** Lo que pagan esta semana: un 20 % más si están encantados, la mitad si están a punto de irse y un 15 % más si llevas su vinilo. */
export const wageOf = (d, C) => r5(d.pay * (d.sat >= 80 ? 1.2 : d.sat < 30 ? .5 : 1) * (C?.livery === d.name ? 1.15 : 1) * (1 + perk(C, 'prensa', 'marca')));
/** Lo que pagan por una victoria: entero si la carrera puntúa y un tercio si no. */
export const winOf = (d, counts = true) => counts || !d.win ? d.win : Math.max(5, r5(d.win / 3));
const please = (C, d, v) => { d.sat = Math.round(clamp(d.sat + v, 0, 100)); };
/** Se acaba una carrera de torneo y, en `eventDone`, el torneo entero: suma para el objetivo y cambia lo contentos que están. */
export function raced(C, place, eye, hits) { for (const d of C.deals) { const k = d.goal?.k; if (k === 'ganar' && place === 1 || k === 'podio' && place < 4) d.at++; if (k === 'pasar') d.at += eye?.D.won || 0; if (k === 'limpio') d.at += eye?.D.hits ?? hits ?? 0; const B = BRANDS[d.name], won = eye?.D.won || 0, bang = eye?.D.hits ?? hits ?? 0; please(C, d, { ganar: place === 1 ? 5 : place > 3 ? -2 : 0, podio: place < 4 ? 3 : place > 7 ? -2 : 0, pasar: won > 2 ? 3 : won ? 0 : -2, limpio: bang > 4 ? -5 : bang > 1 ? -1 : 3 }[B.love] || 0); } }
export function eventDone(C, place, pts, n = 12) { return C.deals.map(d => { const k = d.goal?.k, was = d.sat; if (k === 'mitad' && place <= 6) d.at++; if (k === 'puntos') d.at += pts; please(C, d, clamp((n * .5 - place) * 1.5, -7, 9) + (BRANDS[d.name].love === 'mitad' && place <= 6 ? 3 : 0)); return { name: d.name, was, sat: d.sat, q: progress(C, d), goal: d.goal && { ...d.goal }, bonus: d.bonus, weeks: d.weeks, owe: d.owe, place, n }; }); }
/** Cómo queda un objetivo, para decirlo sin dudas: 'si', conseguido y ya no se pierde; 'casi', se cumple ahora pero puede cambiar; 'va', aún se puede; 'no', perdido; '', no tenía. */
export const verdict = e => !e.q || !e.goal ? '' : e.q.bad ? 'no' : GOALS[e.goal.k].top || e.q.done && GOALS[e.goal.k].now ? 'casi' : e.q.done ? 'si' : 'va';
/** Un acto: con aficionados (`fans`) o con la marca. `mult`: lo bien que ha salido. */
export function appear(C, fans, mult = 1) { for (const d of C.deals) { if (d.goal?.k === 'actos') d.at++; if (d.owe) d.owe--; please(C, d, (fans ? BRANDS[d.name].love === 'actos' || BRANDS[d.name].love === 'fama' ? 8 : 3 : 14) * mult); } }
const book = (C, name) => C.brands[name] ||= { ok: 0, bad: 0, no: 0 };
/** Una semana más: cobran, se cansan un poco y se cierran los contratos. Devuelve {pay, ended: [nombres], log: [{name, good, text}]}. `missed`: había torneo y no lo has corrido. */
export function week(C, missed) {
  const out = { pay: 0, ended: [], log: [] }, abs = C0.absOf(C), next = [];
  for (const d of C.deals) {
    if (missed) please(C, d, -8); else please(C, d, d.sat > 60 ? -1 : 0); out.pay += wageOf(d, C); d.weeks--; const B = book(C, d.name), q = progress(C, d); if (d.weeks > 0 && d.sat > 0) { next.push(d); continue; } out.ended.push(d.name);
    if (d.sat <= 0) { B.bad++; B.no = abs + 26; const lost = Math.min(C.fame, 1.5); C.fame = +(C.fame - lost).toFixed(1); out.log.push({ name: d.name, good: false, short: `${d.name} rompe el contrato`, text: `${d.name} rompe el contrato: hacía semanas que no estaban contentos. No querrán verte en medio año.` }); continue; }
    if (d.owe) { B.bad++; please(C, d, -12 * d.owe); out.log.push({ name: d.name, good: false, short: `${d.name}: sin premio`, text: `Se acaba el contrato con ${d.name} y ${d.owe === 1 ? 'faltaba un acto que prometiste' : `faltaban ${d.owe} actos que prometiste`}. Te quedas sin el premio.` }); } else if (q?.ok) { B.ok++; C.money += d.bonus; out.log.push({ name: d.name, good: true, gain: d.bonus, short: `Premio de ${d.name}`, text: `Contrato cumplido con ${d.name}${d.bonus ? `: te pagan el premio, ${d.bonus} €` : ''}.` }); } else if (q) { B.bad++; if (d.sat < 40) B.no = abs + 12; out.log.push({ name: d.name, good: false, short: `${d.name}: sin premio`, text: `Se acaba el contrato con ${d.name} sin llegar al objetivo: ${GOALS[d.goal.k].text(d.goal.n).toLowerCase()}. Te quedas sin el premio.` }); } else out.log.push({ name: d.name, good: true, short: `Fin del contrato con ${d.name}`, text: `Se acaba el contrato con ${d.name}.` });
    if (d.sat >= 45) d.again = true;
  }
  const back = C.deals.filter(d => d.again).map(d => d.name); C.deals = next; if (!next.some(d => d.name === C.livery)) C.livery = ''; C.offers = []; C.next = back; return out;
}
/** Las marcas con las que acabas contento quieren seguir: se llama con la semana ya cambiada. */
export function renew(C) { C.offers = (C.next || []).map(n => offer(C, n, true)).slice(0, Math.min(2, MAX - C.deals.length)); delete C.next; }

// ---------- ofertas ----------
/** Cuánto encajas con una marca, de -1 a 1, y por qué: [{good, text}]. */
export function fit(C, name) {
  const B = BRANDS[name], F = C.form, out = [], add = (v, text) => { out.push({ v, good: v > 0, text }); }, v = F.v[B.mark];
  if (F.n) { if (B.like.includes(F.t)) add(.35, `Les gusta que seas un piloto ${M.TEMPERS[F.t].name.toLowerCase()}`); if (v !== undefined && v >= 60) add(.3, `Se han fijado en tu ${MARK_NAME[B.mark]}: ${Math.round(v)}`); else if (v !== undefined && v < 38) add(-.25, `Les preocupa tu ${MARK_NAME[B.mark]}: ${Math.round(v)}`); }
  const b = C.brands[name]; if (b?.ok > b?.bad) add(.3, 'Ya cumpliste un contrato con ellos'); else if (b?.bad) add(-.3, 'La última vez no acabó bien'); if (B.love === 'actos' && styleOf(C.looks[C.model]) > 35) add(.25, 'Tu coche se ve de lejos, y eso quieren'); const p = meanPlace(C); if (['ganar', 'podio', 'puntos'].includes(B.love) && recent(C).length) { if (p <= 4) add(.3, 'Saben que vienes de hacer buenos torneos'); else if (p > 8) add(-.2, 'Tus últimos torneos no les convencen'); }
  return { L: out, v: clamp(out.reduce((n, q) => n + q.v, 0), -1, 1) };
}
const MARK_NAME = { s: 'habilidad', reg: 'regularidad', lim: 'limpieza', pel: 'pelea', fre: 'frenada', gom: 'cuidado de los neumáticos', st: 'salida' };
/** Condiciones de partida. `mult`: cuánto de cada cosa respecto a su primera oferta. */
export function terms(C, name, m = { pay: 1, win: 1, bonus: 1, weeks: 8, lv: 0, acts: 0 }, k) { const B = BRANDS[name], u = (34 + C.fame * 1.05) * (RATE[C.cat] + RATE[B.cat]) / 2 * shareOf(C.deals.length) * C0.tiron(C), goal = k || B.goals[0]; return { ...m, name, pay: r5(u * B.mix[0] * m.pay), win: r5(u * .95 * B.mix[1] * m.win), bonus: r5(u * 2.6 * B.mix[2] * m.bonus * m.weeks / 8), goal: { k: goal, n: goalFor(C, goal, m.weeks, m.lv) }, m }; }
function offer(C, name, old = false) { const s = C0.absOf(C) * 13 + NAMES.indexOf(name), G = BRANDS[name].goals, k = G[Math.floor(hash(s, 5) * G.length)], w = name === 'Seguros La Calma' || old ? 12 : 8, t = terms(C, name, { pay: old ? 1.1 : 1, win: 1, bonus: 1, weeks: w, lv: 0, acts: 0 }, k); return { name, k, m: t.m, old, sat: 0 }; }
/** Marcas que te reciben: de tu categoría o de las de abajo, con fama de sobra, sin contrato contigo y sin enfado. */
export const open = C => NAMES.filter(n => plays(n, C.cat) && BRANDS[n].fame <= C.fame && !C.deals.some(d => d.name === n) && !ESC.pegas(C).some(d => d.name === n) && !((C.brands[n]?.no || 0) > C0.absOf(C)));
/** Sales a llamar puertas: hasta tres marcas distintas quieren hablar. Las mismas para una semana y una fama. */
export function pitch(C) { const s = C0.absOf(C) * 7 + C.acts, L = open(C); return L.map((n, i) => [n, hash(s, i * 31 + NAMES.indexOf(n)) - fit(C, n).v * .3 - BRANDS[n].fame / 90]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(e => offer(C, e[0])); }
/** ¿Cabe esta oferta? Quien ya estaba contigo puede renovar aunque hayas perdido huecos. */
export const roomFor = (C, o) => C.deals.length < (o?.old ? MAX : capOf(C));
/** Firma: con lo negociado (`t`, de `terms`) o, si no se dice, con la primera oferta. */
export function sign(C, i, t) { const o = C.offers[i]; if (!o || !roomFor(C, o)) return false; const q = t || terms(C, o.name, o.m, o.k); C.deals.push({ name: o.name, weeks: q.weeks, of: q.weeks, pay: q.pay, win: q.win, bonus: q.bonus, goal: { ...q.goal }, at: 0, sat: 62, owe: q.acts || 0, zone: freeSpot([...C.deals, ...ESC.pegas(C)]) }); C.offers.splice(i, 1); C.offers = C.offers.filter(q => roomFor(C, q)); return true; }

// ---------- la negociación ----------
const SAY = {
  hola: ['Esto es lo que habíamos pensado. ¿Qué te parece?', 'Vamos al grano: esta es nuestra oferta.', 'Nos gusta cómo corres. Mira estos números.'], si: ['De acuerdo. Lo apunto.', 'Puede ser. Vale, así se queda.', 'Me convence. Trato hecho en eso.'], medio: ['Tanto no. Pero puedo acercarme a esto.', 'Partimos la diferencia y seguimos hablando.', 'Es más de lo que traía pensado. Hasta aquí llego por ahora.'],
  no: ['Eso se sale de lo que podemos pagar.', 'Con ese dinero ficho a otra persona.', 'No. Y no vuelvas a pedir algo así.'], ultima: ['Es mi última oferta. La tomas o me levanto.', 'Tengo a otro piloto esperando fuera. Es lo que hay.', 'No hay más dinero. Decide ya.'], farol: ['Está bien, está bien… Algo más podía estirarlo.', 'Me has pillado. Subo un poco, y ya.'], adios: ['Hemos terminado. Buena suerte.', 'Así no se puede hablar. Adiós.', 'Se acabó mi tiempo y mi paciencia.'], prisa: ['¿Sigues ahí? Tengo otra reunión.', 'El silencio no ayuda, ¿eh?', 'Se me hace tarde.'], baja: ['Eso sí me gusta oírlo.', 'Así da gusto negociar.'],
};
export const ARGS = { resultados: ['Tus resultados', 'Enseñas tus últimos torneos'], fama: ['Tu fama', 'Les recuerdas cuánta gente te sigue'], coche: ['Tu coche', 'Les enseñas cómo se vería su nombre'], otra: ['Tengo otra oferta', 'Puede ser verdad o un farol'] };
export class Deal {
  /** `i`: qué oferta de C.offers. */
  constructor(C, i) { const o = C.offers[i], B = BRANDS[o.name], f = fit(C, o.name).v, s = C0.absOf(C) * 101 + NAMES.indexOf(o.name) * 7; Object.assign(this, { C, i, o, B, seed: s, n: 0, name: o.name, now: { ...o.m }, ask: { ...o.m }, max: 1.17 + f * .11 + hash(s, 3) * .14 + (o.old ? .06 : 0), calm: Math.round(clamp(78 + f * 14 + hash(s, 9) * 12, 40, 100)), last: null, end: null, used: {}, hist: [] }); this.calm = Math.max(20, this.calm - 15 * (o.sat || 0)); o.sat = (o.sat || 0) + 1; /* volver a sentarse con la misma marca la cansa */ this.start = this.calm; this.hear('hola'); }
  rnd() { return hash(this.seed, 1000 + ++this.n * 17); }
  hear(k) { this.mood = k; this.line = SAY[k][Math.floor(this.rnd() * SAY[k].length)]; this.hist.push([k, this.line]); return k; }
  /** Lo que le cuestan unas condiciones a la marca, con su primera oferta en 1. */
  worth(m) { const X = this.B.mix, W = [X[0] * 1, X[1] * .45, X[2] * .4], sum = W[0] + W[1] + W[2], b = this.o.m; return (W[0] * m.pay / b.pay + W[1] * m.win + W[2] * m.bonus) / sum - (this.felt(m) ? m.lv * .09 : 0) - m.acts * .045 - (m.weeks - b.weeks) / 4 * .015; }
  /** ¿Cambia algo pedir otra dificultad? Hay objetivos tan cortos que da igual. */
  felt(m) { return !!m.lv && goalFor(this.C, this.o.k, m.weeks, m.lv) !== goalFor(this.C, this.o.k, m.weeks, 0); }
  /** Cuánto más les pides que lo que ofrecen ahora, en tanto por uno. */
  get greed() { return this.worth(this.ask) - this.worth(this.now); }
  /** Lo que se nota desde tu lado de la mesa: '', si aún no has pedido nada. */
  get hint() { const g = this.max - this.worth(this.now); return !this.hist.some(h => ['si', 'medio', 'no', 'farol'].includes(h[0])) ? '' : g > .14 ? 'Ha contestado enseguida: aún le queda margen.' : g > .05 ? 'Mira los números dos veces: le queda algo, no mucho.' : 'Cierra la carpeta despacio: está en su tope.'; }
  /** Mueve una condición de lo que vas a pedir. */
  move(k, d) { const a = this.ask, b = this.now; if (this.end) return false; const was = a[k]; if (k === 'weeks') a.weeks = WEEKS[clamp(WEEKS.indexOf(a.weeks) + d, 0, 2)]; else if (k === 'lv') { const v = clamp(a.lv + d, -1, 1); if (v && !this.felt({ ...a, lv: v })) return false; a.lv = v; } else if (k === 'acts') a.acts = clamp(a.acts + d, 0, 3); else a[k] = +clamp(a[k] + d * .1, Math.min(b[k], .5), 2.5).toFixed(2); return a[k] !== was; }
  lose(v) { this.calm = Math.round(clamp(this.calm - v / this.B.calm, 0, 100)); if (this.calm <= 0) this.quit(); return this.end; }
  quit() { this.end = 'roto'; this.hear('adios'); const b = book(this.C, this.name); b.no = Math.max(b.no, C0.absOf(this.C) + 10); this.C.offers.splice(this.i, 1); }
  /** Propones lo que has puesto. Devuelve 'si', 'medio', 'no', 'baja', 'farol' o 'adios'. */
  propose() {
    if (this.end) return null; const g = this.greed, x = this.worth(this.ask), y = this.worth(this.now), take = f => { for (const k of ['pay', 'win', 'bonus']) this.now[k] = +(this.now[k] + (this.ask[k] - this.now[k]) * f).toFixed(3); for (const k of ['weeks', 'lv', 'acts']) if (f > .55 || this.ask[k] !== this.now[k] && (k === 'lv' ? this.ask.lv > this.now.lv : k === 'acts' ? this.ask.acts > this.now.acts : f > .3)) this.now[k] = this.ask[k]; this.ask = { ...this.now }; };
    if (g <= .002) { const same = g > -.002; take(1); if (same) return 'igual'; this.calm = Math.round(Math.min(100, this.calm + 6 + -g * 60)); return this.hear('baja'); }
    if (this.last) { if (this.last === 'cierta') { this.quit(); return 'adios'; } this.last = null; this.used.farol = true; this.max += .05; /* lo que se guardaba */ take(clamp((this.max - y) / g, 0, .8)); this.calm = Math.max(this.calm, 22); return this.hear('farol'); }
    const over = x - this.max; let r; if (over <= 0 && (g < .11 || this.rnd() < .55)) { take(1); r = 'si'; } else if (over <= .12) { take(clamp((Math.min(x, this.max) - y) / g, 0, 1) * .6); r = 'medio'; } else r = 'no';
    if (this.lose(3 + g * 75 + Math.max(0, over) * 70)) return 'adios'; this.hear(r); if (r === 'no') this.ask = { ...this.now };
    if (!this.used.farol && !this.last && r !== 'si' && (this.calm < 38 || this.hist.length > 7 || this.hist.length > 3 && this.rnd() < .4)) { this.last = this.rnd() < this.B.bluff ? 'farol' : 'cierta'; this.hear('ultima'); } return r;
  }
  /** Un argumento, una vez cada uno. Si es verdad y a esta marca le importa, abre la mano; si no, cansa. */
  argue(k) {
    if (this.end || this.used[k] || !ARGS[k]) return null; this.used[k] = true; const C = this.C, B = this.B, L = recent(C), p = meanPlace(C); let good, text;
    if (k === 'resultados') { good = L.length > 1 && p <= 6; text = good ? 'Mira la lista de puestos y asiente.' : L.length < 2 ? '«Has corrido muy poco. ¿Qué quieres que mire?»' : '«¿Esos son los buenos? Prefiero no ver los malos».'; }
    else if (k === 'fama') { good = C.fame >= B.fame + 6 && C.fame > 9; text = good ? '«Es verdad, en la oficina te conocen».' : '«He preguntado por ti y nadie sabía quién eras».'; } else if (k === 'coche') { good = styleOf(C.looks[C.model]) > 30; text = good ? '«Con ese coche, nuestro nombre se ve seguro».' : '«Es un coche muy normal. No llama la atención».'; }
    else { const real = C.offers.length > 1 || C.deals.length > 0; good = real || this.rnd() < .48; text = real ? 'Se nota que es verdad. Se pone en guardia.' : good ? 'Se lo ha creído. Traga saliva.' : '«¿Otra oferta? ¿De quién? Ya me parecía».'; if (!good) this.lose(16); }
    const care = { resultados: ['ganar', 'podio', 'puntos', 'mitad'], fama: ['fama', 'actos'], coche: ['actos', 'fama', 'pasar'], otra: ['ganar', 'fama', 'podio', 'pasar'] }[k].includes(B.love); if (this.end) return { good, text: this.line }; if (good) { this.max += care ? .09 : .045; this.calm = Math.min(100, this.calm + (care ? 9 : 4)); } else if (k !== 'otra') this.lose(9); this.mood = good ? 'baja' : 'no'; if (!this.end) this.line = text; return { good, text: this.line };
  }
  /** Se acaba el tiempo para contestar. */
  late() { if (this.end) return; if (this.last === 'cierta') return this.quit(); if (!this.lose(14)) this.hear('prisa'); }
  get terms() { return terms(this.C, this.name, this.now, this.o.k); }
  get asked() { return terms(this.C, this.name, this.ask, this.o.k); }
  sign() { if (this.end || !sign(this.C, this.i, this.terms)) return false; this.end = 'firmado'; return true; }
  /** Te levantas: la marca no se enfada, pero esa oferta se pierde. */
  leave() { if (this.end) return; this.end = 'fuera'; this.C.offers.splice(this.i, 1); const b = book(this.C, this.name); b.no = Math.max(b.no, C0.absOf(this.C) + 3); }
  /** Segundos para contestar en cada turno. */
  get time() { return this.last ? 12 : this.calm < 40 ? 16 : 24; }
}

// ---------- partidas guardadas ----------
export function clean(C, raw) {
  const n = (v, max, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(max, Math.round(v)) : d, arr = L => Array.isArray(L) ? L : [], seen = new Set();
  C.deals = arr(raw.deals).filter(d => BRANDS[d?.name] && n(d.weeks, 16) && !seen.has(d.name) && seen.add(d.name)).slice(0, MAX).map(d => { const w = n(d.weeks, 16), g = d.goal, G = GOALS[g?.k] && n(g.n, 9999); return { name: d.name, weeks: w, of: Math.max(w, n(d.of, 16, 8)), pay: n(d.pay, 2000), win: n(d.win, 5000), bonus: G ? n(d.bonus, 9000) : 0, goal: G ? { k: g.k, n: G } : null, at: n(d.at, 9999), sat: n(d.sat, 100, 62), owe: n(d.owe, 3), zone: ZONES[d.zone] ? d.zone : '' }; });
  { const used = new Set(); for (const d of C.deals) if (!d.zone || used.has(d.zone)) d.zone = ''; else used.add(d.zone); for (const d of C.deals) d.zone ||= freeSpot(C.deals); } C.livery = C.deals.some(d => d.name === raw.livery) ? raw.livery : ''; // las partidas de antes no tenían pegatinas
  const m = (q, k, a, b, d) => Number.isFinite(q?.[k]) ? clamp(q[k], a, b) : d; C.offers = arr(raw.offers).filter(o => BRANDS[o?.name] && BRANDS[o.name].goals.includes(o.k) && !C.deals.some(d => d.name === o.name)).slice(0, 3).map(o => ({ name: o.name, k: o.k, m: { pay: m(o.m, 'pay', .5, 2.5, 1), win: 1, bonus: 1, weeks: WEEKS.includes(o.m?.weeks) ? o.m.weeks : 8, lv: 0, acts: 0 }, old: !!o.old, sat: n(o.sat, 9) })); // las ofertas de antes no tenían objetivo: se vuelven a pedir
  C.brands = {}; for (const k of NAMES) { const b = raw.brands?.[k]; if (b && typeof b === 'object') { const q = { ok: n(b.ok, 99), bad: n(b.bad, 99), no: n(b.no, 1e6) }; if (q.ok || q.bad || q.no) C.brands[k] = q; } }
}
