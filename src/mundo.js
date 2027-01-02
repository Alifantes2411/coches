// El mundo de los pilotos: más de trescientos, cien o más en cada categoría, creados al azar, con su edad, su carácter y su coche. Entrenan, ganan dinero, mejoran el coche, se retiran y dejan sitio a los jóvenes.
// Cada dos semanas hay un torneo de tres carreras en un país. La clasificación funciona como la del tenis: suman los puntos de las últimas 52 semanas y los de hace un año caducan. Sin dependencias gráficas.
import { rivalAds, teamAds } from './patros.js'; import { colores, deClave } from './escudos.js'; import { PUSH, hardish } from './conduccion.js';
import { CARS, TRACKS, buildRating, engineSpec, partIds, partSet } from '../engine/index.ts';
import * as PARTS from './parts.js';
import { roce } from './altura.js';
import { gradeOf, topGrade } from './grados.js';
import { MADE_IDS, REAL_IDS, bodyOf, isReal, realOn, topOf } from './catalogo.js';
import { NATIONS, firstNames, lastNames } from './drivers.js';
import { LOOK, fitsCar, stockLook } from './aspecto.js';
import { COUNTRIES, URBAN, homeOf, layoutsOf } from './paises.js';
import * as H from './historia.js';
import * as HUM from './humanos.js';
import * as AMB from './ambicion.js';
import { corre } from './simula.js';
import { PLACES, fitOf, moodOf, own, tasteOf, towMark, wetMark, wetWord } from './personalidad.js';
import { skyOf } from './clima.js';
import { TITLES, hardOf, hardText, homeId, planOf } from './temporada.js';
export { TITLES, hardOf, hardText };
import * as RULE from './limites.js';
import { YEAR, eventAt, eventWeek } from './calendario.js';
export { YEAR, eventWeek, PAINTS, VENUES };
import REAL from './assets/tiempos.json';
import ARCADE from './assets/tiempos-arcade.json';
import TOPE from './assets/records.json';
export const GRID = 12; // coches por cat (nivel) de un torneo: siempre doce, contigo dentro. Los inscritos y las fases van de doce en doce
// ---------- categorías: se corre en la del piloto, y el coche no puede pasar de sus CV ----------
/** Tope de Amateur: 100 CV. Con marcas reales es de 110, porque el más flojo de esos diez coches ya tiene 101. */
const SMALL = [100, 110];
/** max: CV del coche (en Élite no hay límite); size: pilotos que tiene, múltiplo de doce y contándote a ti en la tuya; k: por cuánto se multiplican los puntos. */
export const CLASSES = [{ id: 'P', name: 'Amateur', get max() { return SMALL[+realOn()]; }, size: 120, k: 1 }, { id: 'T', name: 'Turismos', max: 400, size: 108, k: 2 }, { id: 'X', name: 'Élite', max: Infinity, size: 108, k: 4 }], PEOPLE = CLASSES.reduce((n, c) => n + c.size, 0) - 1; // pilotos además de ti: nunca menos de cien por categoría
/** Rivales de una categoría: en la tuya, uno menos, porque el sitio es tuyo. `W.yo`: tu categoría. */
export const sizeOf = (W, id) => catOf(id).size - (W.yo === id ? 1 : 0);
export const catOf = id => CLASSES.find(c => c.id === id), nextCat = id => CLASSES[CLASSES.findIndex(c => c.id === id) + 1], prevCat = id => CLASSES[CLASSES.findIndex(c => c.id === id) - 1];
export const classOf = hp => CLASSES.find(c => hp <= c.max) || CLASSES[2], unlimited = c => c.max === Infinity, limitText = c => unlimited(c) ? 'sin límite de CV' : `hasta ${c.max} CV`, classText = c => `${c.name}, ${limitText(c)}`, ofLimit = (hp, c) => unlimited(c) ? `${hp} CV, sin límite` : `${hp} de ${c.max} CV`;
/** Los que pueden ir a la fase de ascenso y los que suben. Lo mismo vale por abajo: los 24 últimos de Turismos y de Élite se juegan el puesto y los 10 más lentos bajan. */
export const CUT = 24, UP = 10;
/** EL REPARTO DE PUNTOS, todo aquí. `race`: cada una de las tres carreras; `extra`: los tres primeros de la general; `less`: lo que queda de esos puntos al bajar un nivel (Japón 2 da el 75 % de Japón 1; Japón 3, el 75 % de Japón 2). Ganarlo todo en el nivel 1 da 100 en Amateur. Se redondea al final, con el multiplicador de la categoría ya puesto. */
export const SCALE = { race: [25, 18, 15, 12, 10, 8, 6, 4, 3, 2, 1, 0], extra: [25, 15, 10], less: .75 };
const worth = (v, cls, lv) => Math.round((v || 0) * SCALE.less ** (Math.max(1, lv || 1) - 1) * catOf(cls).k);
export const pointsFor = (cls, place, lv) => worth(SCALE.race[place - 1], cls, lv), extraFor = (cls, place, lv) => worth(SCALE.extra[place - 1], cls, lv), mostOf = (cls, lv) => 3 * pointsFor(cls, 1, lv) + extraFor(cls, 1, lv);
const PURSE = { P: 1100, T: 2230, X: 6600 }, SHARE = [1, .65, .45, .32, .24, .18, .13, .1, .08, .06, .05, .04, .03, .03, .03]; // lo que ganan los rivales por torneo, en el nivel 1
/** Lo que queda de la bolsa de un torneo al bajar de nivel: el nivel 1 paga entero, el 2 un 12 % menos y del 3 para abajo, casi una cuarta parte menos. En Amateur todos los niveles pagan lo mismo, para que quien empieza abajo no tarde más en subir. Lo mismo para ti y para los rivales. */
export const bolsa = (lv, cls) => cls === 'P' ? 1 : Math.max(.76, .88 ** (Math.max(1, lv || 1) - 1));
/** Lo que se cobra al acabar el año por el puesto en la general de cada categoría, del primero al décimo, y la fama que da. Lo mismo para ti y para los rivales. */
export const GENERAL = { pay: { P: 1000, T: 5000, X: 30000 }, share: [1, .7, .5, .36, .27, .2, .16, .13, .11, .1], fa: [6, 4, 3, 2, 1.5, 1, 1, 1, 1, 1] };
export const premioGeneral = (cls, pos) => Math.round(GENERAL.pay[cls] * (GENERAL.share[pos - 1] || 0) / 10) * 10;
/** Ayuda de la Federación a quien sube de categoría, para poner el coche al día. Lo mismo para ti y para los rivales. */
export const AYUDA = { T: 3000, X: 12000 };
/** Hasta dónde llega la fama en cada categoría: en Amateur no te conoce todo el país por mucho que ganes. */
export const TECHO = { P: 62, T: 84, X: 105 }; /** Lo que queda por subir, de 0 a 1: hasta media altura sube como siempre, y cerca del techo de la categoría se frena. */
export const hueco = (fa, cls) => Math.max(0, Math.min(1 - fa / 104, 1 - (fa / (TECHO[cls] || 105)) ** 1.35));
// ---------- carácter: cambia de verdad cómo conducen los rivales (race.js) ----------
/** near: a qué distancia se pega y ataca; room: hueco que deja al adelantar; late: apura la frenada; err: fallos; wet: ritmo con agua; block: cierra la puerta; nerve: lo que pierde con alguien detrás; form: cuánto varía de un día a otro; fold: cuánto le pesa la presión; rage: cuánto le dura el enfado si le pasan; late2: lo que se guarda para el final; tow: cuánto busca el rebufo; wait: se queda a rebufo sin pasar hasta que llega el final; dive: cuánto apura al tirarse por dentro; solo: lo que gana sin nadie cerca; wild: lo gordos que son sus fallos; like y dislike: dónde se crece y dónde sufre. Lo de cada piloto sale de aquí y de su habilidad y su experiencia (personalidad.js) */
export const TEMPERS = {
  agresivo: { name: 'Agresivo', note: 'Se pega, frena tarde y busca hueco donde no lo hay.', near: .72, room: .88, late: 1.10, err: 1.5, wet: .97, block: .5, nerve: 0, form: 7, fold: .35, rage: 1, late2: .5, tow: 1, wait: 0, dive: .05, ataca: 1, solo: 0, wild: .3, like: 'urbano', dislike: 'tierra' },
  fino: { name: 'Fino', note: 'Conduce suave y deja sitio. Con lluvia es de los mejores.', near: 1.15, room: 1.08, late: .96, err: .5, wet: 1.06, block: .1, nerve: .01, form: 5, fold: .6, rage: .2, late2: 0, tow: .75, wait: .3, dive: .015, ataca: .1, solo: .004, like: 'revirado', dislike: 'urbano' },
  constante: { name: 'Constante', note: 'Nunca falla y nunca sorprende. Todas las vueltas iguales.', near: 1.05, room: 1, late: .98, err: .25, wet: 1, block: .3, nerve: 0, form: 2.5, fold: .3, rage: .3, late2: 0, tow: .65, wait: .2, dive: .02, ataca: .25, solo: 0, like: 'revirado', dislike: 'tierra' },
  temerario: { name: 'Temerario', note: 'Rapidísimo hasta que se sale. O gana o acaba fuera.', near: .80, room: .92, late: 1.14, err: 2.6, wet: .92, block: .2, nerve: 0, form: 12, fold: .7, rage: .9, late2: 1, tow: .95, wait: 0, dive: .06, ataca: .9, solo: .012, wild: 1, like: 'tierra', dislike: 'revirado' },
  defensivo: { name: 'Defensivo', note: 'Pasarle cuesta mucho: tapa el interior en cada recta.', near: 1.1, room: 1, late: 1, err: .8, wet: 1, block: 1, nerve: 0, form: 5, fold: .5, rage: .3, late2: .3, tow: .55, wait: .2, dive: .02, ataca: .3, solo: 0, like: 'urbano', dislike: 'rapido' },
  nervioso: { name: 'Nervioso', note: 'Solo va muy rápido. Con alguien detrás empieza a fallar.', near: 1.05, room: 1.05, late: 1.02, err: 1.1, wet: .96, block: .1, nerve: .035, form: 9, fold: 1.4, rage: .1, late2: 0, tow: .6, wait: 0, dive: .025, ataca: .45, solo: .012, like: 'rapido', dislike: 'urbano' },
  calculador: { name: 'Calculador', note: 'Espera a que fallen los demás y ataca al final.', near: 1.2, room: 1, late: 1.02, err: .4, wet: 1.02, block: .4, nerve: 0, form: 4, fold: .2, rage: .5, late2: 1, tow: 1, wait: 1, dive: .03, ataca: .2, solo: 0, like: 'rapido', dislike: 'tierra' },
};
const KINDS = Object.keys(TEMPERS);
/** Nombre corto de un circuito para las noticias. */
export const placeOf = id => TRACKS[id].name.replace(/^Tramo del? (la )?|^Circuito de (la )?/, '');
// ---------- coches de los pilotos: siete escalones de piezas, sin pasar de lo que aguanta cada motor. El tercer dato, desde qué grado de categoría la montan (4, Turismos; 5, Élite) ----------
const STEPS = [[], [['airFilter', 'AirFilter_Sport'], ['exhaust', 'Exhaust_Sport']], [['ecu', 'ECU_Remap_Stage1'], ['tyres', 'Tire_Sport_Street']], [['suspension', 'Susp_Street_Lowering'], ['brakes', 'Brakes_Sport_Slotted'], ['weight', 'Weight_Reduction_Stage1']], [['turbo', 'Turbo_Kit_LowBoost'], ['differential', 'Diff_Helical_Torsen']], [['camshaft', 'Camshaft_Sport', 4], ['internals', 'Internals_Forged', 4], ['exhaust', 'Exhaust_Titanium'], ['weight', 'Weight_Reduction_Stage2'], ['suspension', 'Susp_Coilover_Track'], ['tyres', 'Tire_SemiSlick_Track']], [['internals', 'Internals_Race', 4], ['camshaft', 'Camshaft_Race', 4], ['ecu', 'ECU_Standalone_Stage2'], ['turbo', 'Turbo_Kit_HighBoost'], ['brakes', 'Brakes_BigBrake_4Piston'], ['weight', 'Weight_Reduction_Stage3'], ['cooling', 'Intercooler_Race', 4], ['clutch', 'Clutch_Race', 4], ['ecu', 'ECU_Race_Stage3', 5], ['exhaust', 'Exhaust_Race', 5], ['weight', 'Weight_Reduction_Stage4', 5], ['suspension', 'Susp_Race_3Way', 5], ['brakes', 'Brakes_Carbon_6Piston', 5]]];
export const GAINS = ['', 'estrena filtro y escape deportivos', 'reprograma el motor y monta gomas deportivas', 'baja el coche y mejora los frenos', 'monta un turbo', 'aligera el coche y monta gomas semi-slick', 'monta su coche definitivo'];
const PRICE = [0, 440, 680, 960, 3150, 4100, 7500], ladders = {}; export const TOP = STEPS.length - 1;
let LIMIT = () => 200, WORTH = () => 3000; /** Límite de CV y precio de cada coche: los da la tienda (carrera.js). */ export const setShop = (limit, worth) => { LIMIT = limit; WORTH = worth; };
const hpOf = (m, b) => Math.round(engineSpec(CARS[m], partSet(partIds(CARS[m], b))).hp);
/** Montajes de un modelo en una categoría, del de serie al más preparado: [{build, hp, pr}]. Las piezas que pasarían de los CV permitidos o del grado de la categoría se quedan fuera. `plain`: sin las piezas de la 1.19.0, para que el sorteo de limitaciones de cada semana no cambie en una partida empezada. */
export function ladder(m, cls = 'X', cv, plain) { return ladders[m + (cv || cls) + (plain ? '-' : '')] ||= (() => { let b; const cap = b => topOf(m) < Infinity ? Math.min(topOf(m), cv || catOf(cls).max, cls === 'X' ? Infinity : LIMIT(m, b)) : cv ? cv > 400 ? cv : Math.min(LIMIT(m, b), cv) : unlimited(catOf(cls)) ? Math.max(700, LIMIT(m, b)) : Math.min(LIMIT(m, b), catOf(cls).max); const top = cls ? topGrade(cls) : cv ? topGrade(clubClass(cv)) : 5; return STEPS.map(L => { for (const [s, p, from] of L) { if (from && plain || top < (from || 1) || gradeOf(p) > top || !PARTS.choices(m, b, s).list.includes(p)) continue; const n = PARTS.withPart(m, b, s, p); if (hpOf(m, n) <= cap(n)) b = n; } return { build: b, hp: hpOf(m, b), pr: buildRating(CARS[m], b) }; }); })(); }
export const carOf = p => ladder(p.m, p.k)[p.v], tierOf = p => p.k;
/** Nivel de un piloto medio en cada categoría. */ const ABLE = { P: 45, T: 70, X: 87 };
/** El montaje que mejora de verdad a otro, o el mismo si ya no hay más. */ const above = (L, v, n) => { for (; n > 0; n--) { const j = L.findIndex((q, i) => i > v && q.pr > L[v].pr + 2); if (j < 0) break; v = j; } return v; };
/** El coche con el que un rival se presenta a un torneo o a una fase: en difícil, los que están en la mitad buena de su categoría llevan una mejora más que en normal, siempre dentro de los CV y del grado de su categoría. En Élite, en Amateur van con todo lo que cabe en sus CV, y en las otras dos llevan tres mejoras más, y cuatro los más buenos: son las mismas piezas que puedes comprar tú. No depende de cómo vayas tú. */
export const rigOf = (p, level) => { const L = ladder(p.m, p.k); if (level === 'elite') return L[above(L, p.v, p.k === 'P' ? TOP : keen(p) >= ABLE[p.k] + 4 ? 4 : 3)]; return level === 'hard' && keen(p) >= ABLE[p.k] ? L.slice(p.v + 1).find(q => q.pr > L[p.v].pr + 2) || L[p.v] : L[p.v]; };
/** Coches con los que se corre en cada categoría. */
const GENUINE = { P: ['c3', 'p206', 'fiesta', 'ibiza', 'clio', 'polo'], T: ['corsa', 'punto', 'mini', 'corsa', 'punto', 'p206', 'c3'], X: ['mini', 'delta', 'mini', 'delta', 'punto'] };
// de los inventados corren los que tienen planta de correr: ni camionetas, ni monovolúmenes, ni todocaminos grandes. En Amateur, los que caben en un sueldo
const RACY = ['urbano', 'kei', 'compacto', 'tres', 'berlina', 'familiar', 'coupe', 'muscular', 'central', 'clasico', 'suv', 'camperita']; let made;
const invented = () => made ||= (() => { const L = MADE_IDS.filter(id => RACY.includes(bodyOf(id))).map(id => [id, hpOf(id), WORTH(id)]), on = f => L.filter(f).map(q => q[0]); return { P: on(([, hp, p]) => hp >= 62 && hp <= 100 && p < 12500), T: on(([, hp, p]) => hp >= 118 && hp <= 300 && p < 44000), X: on(([id, hp]) => hp >= 220 && bodyOf(id) !== 'suv') }; })();
/** Los coches de una categoría, del más flojo al más rápido con todas las piezas. */
const lines = {}, rated = k => lines[k + realOn()] ||= [...new Set(fit(k))].sort((a, b) => ladder(a, k)[2].pr - ladder(b, k)[2].pr);
const SKILL = { P: [14, 60], T: [42, 78], X: [58, 94] };
/** Coche para un piloto: quien es bueno encuentra quien le preste uno rápido, y al que empieza le toca uno humilde. */
const ride = (p, r) => { const L = rated(p.k), [a, b] = SKILL[p.k], q = (levelOf(p) - a) / (b - a) * .72 + r() * .42 - .06; return L[Math.max(0, Math.min(L.length - 1, Math.floor(q * L.length)))]; };
const fit = k => (realOn() ? GENUINE : invented())[k], fits = p => hpOf(p.m) <= catOf(p.k).max;
// ---------- límites de las carreras que no puntúan ----------
/** Escalones de potencia con los que se buscan rivales parecidos a tu coche en copas y retos. */
export const CLUBS = [85, 105, 150, 170, 220, 300, 360, 9999], clubText = RULE.ruleText, clubOf = hp => CLUBS.find(v => hp <= v), clubClass = q => (cv => cv > 400 ? 'X' : cv > Math.max(105, SMALL[+realOn()]) ? 'T' : 'P')(RULE.ruleOf(q).cv);
/** Si con alguno de sus montajes un modelo entra en una limitación (limites.js; un número es solo el tope de CV). */
const entries = (m, q) => RULE.typeFits(q, m) && hpOf(m) <= q.cv && ladder(m, '', q.cv, true)[TOP].hp >= (q.min || 0);
/** Los que entran con potencia para pelear, cerca del tope. */
const strong = q => { const low = q.cv >= RULE.FREE ? 300 : q.cv * .86; return (realOn() ? REAL_IDS : MADE_IDS).filter(m => (realOn() || RULE.special(q) || RACY.includes(bodyOf(m))) && entries(m, q) && ladder(m, '', q.cv, true)[TOP].hp >= low && hpOf(m) > q.cv * .45); };
/** Los coches de los rivales en una limitación: los que tienen potencia para pelear y, si son pocos, los cinco mejores de los que entran; en las de un solo tipo de coche, los tres más potentes. */
const clubs = {}, clubCars = v => { const q = RULE.ruleOf(v); return clubs[RULE.ruleKey(q) + realOn()] ||= (() => { const L = strong(q); return L.length > 2 ? L : (realOn() ? REAL_IDS : MADE_IDS).filter(m => (realOn() || RULE.special(q) || RACY.includes(bodyOf(m))) && entries(m, q)).sort((a, b) => { const A = ladder(a, '', q.cv, true)[TOP], B = ladder(b, '', q.cv, true)[TOP]; return q.kind ? B.hp - A.hp : B.pr - A.pr; }).slice(0, q.kind ? 3 : 5); })(); };
/** El mismo piloto con el coche que lleva a una carrera limitada: el suyo, si da la talla, o uno que siempre alquila para ese límite. */
export function clubbed(p, v) { const L = clubCars(v); return L.includes(p.m) ? p : L.length ? { ...p, m: L[(p.i * 31 + RULE.ruleOf(v).cv) % L.length] } : p; }
/** Su montaje: lo que ha podido mejorar el coche, y nunca por debajo de los CV que se piden. */
export const clubCar = (p, v, level) => { const { cv, min = 0 } = RULE.ruleOf(v), L = ladder(p.m, '', cv); let k = level === 'elite' ? above(L, p.v, 3) : p.v; while (k < TOP && L[k].hp < min) k++; return L[k]; };
/** Aspecto del coche de un piloto: siempre el suyo, y más vistoso cuanto más ha mejorado. */
export function lookFor(p) {
  const L = stockLook(), r = seq(p.i * 7919 + 13), pick = (k, a = 0) => { const K = LOOK[k].list.filter((q, i) => !i || fitsCar(p.m, k, q.id)); return K[Math.min(K.length - 1, a + Math.floor(r() * (K.length - a)))].id; }, tone = ['#f4f4f0', '#111315', '#e02d1b', '#ffc73a', '#1a4fa8', '#0f7a3c', '#e8640c']; L.num = p.d || 0; L.ads = teamAds(p.v > 0 || p.k !== 'P' ? rivalAds(p.i, p.k) : '', p.y); /* las suyas y las dos de su escudería */ const w = pick('wrap', 1), d = pick('design', 1), c1 = tone[Math.floor(r() * 7)], c2 = tone[Math.floor(r() * 7)], s = pick('spoiler', 1), f = pick('front', 1), k = pick('skirts', 1), h = pick('hood', 1), t = pick('tips', 1);
  if (p.v > 0) L.design = d; if (p.v > 1) Object.assign(L, { wrap: w, c1, c2: c2 === c1 ? '#111315' : c2 }); if (p.v > 2) Object.assign(L, { front: f, spoiler: s, calipers: 'rojo' }); if (p.v > 3) Object.assign(L, { skirts: k, hood: h, tips: t }); if (p.v > 4) L.arches = 'anchas';
  // cada parte del vinilo, de un color distinto; los más preparados llevan además cristales, faros y neón a su gusto
  if (p.y && p.v > 1) { const k = colores(deClave(p.y[3])); L.c1 = k.fondo; L.c2 = k.detalle; } /* los cinco de una escudería van con sus colores */ const other = (...no) => { const K = tone.filter(c => !no.includes(c)); return K[Math.floor(r() * K.length)]; }; L.c3 = other(L.c1, L.c2); L.c4 = other(L.c1, L.c2, L.c3); const q = r(), g = r(), z = ['#1f6bff', '#22ff5a', '#ff1c12', '#a12bff', '#ff7a10', '#00e0ff', '#ff2fa0'][Math.floor(r() * 7)]; if (p.v > 2 && q < .5) Object.assign(L, { tint: 'oscuras', ct: ['#101418', '#0c2f6b', '#5a3510', '#0d4a2a', '#3a1266'][Math.floor(g * 5)] }); if (p.v > 3 && g < .4) L.lights = pick('lights', 1); if (p.v > 3 && q > .72) Object.assign(L, { neon: 'bajos', n1: z, n2: z, n3: z }); if (p.v > 2 && g > .75) { L.rims = 'propio'; L.cw = other(p.c); } if (p.v > 0) L.plate = pick('plate'); if (p.v > 3) { const z = pick('rear', 1), t = pick('roof', 1), a = pick('arches', 1); if (r() < .6) L.rear = z; if (r() < .25 && t !== 'cofre') L.roof = t; if (p.v > 4 || g < .35) L.arches = a; } for (let t; (t = roce(p.m, L, carOf(p).build));) L[t.slot] = 'serie'; return L; // si con su suspensión una pieza tocaría el suelo, no la lleva
}
// ---------- azar repetible: el mundo entero sale de un número y se puede guardar y seguir ----------
export function seq(s) { s = (s >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dice = W => { W.seed = (Math.imul(W.seed, 1103515245) + 12345) >>> 0; return seq(W.seed); }, bell = r => (r() + r() + r() + r() - 2) * 1.0; // de -2 a 2, casi siempre cerca de 0
const PAINTS = ['#b0060d', '#08090b', '#eceded', '#9ea4aa', '#3d4248', '#1a4fa8', '#4f9fd0', '#0f5a34', '#e0b008', '#d9560c', '#5b1f6e', '#0b6b73'];
export const nameOf = p => `${p.f} ${p.l}`, shortOf = p => `${p.f[0]}. ${p.l}`;
/** Piloto nuevo, con un utilitario. `young`: chaval que empieza con un coche de serie. */
function born(W, r, young) {
  const n = NATIONS[r() < .22 ? 0 : Math.floor(r() * NATIONS.length)]; let f, l, k = 0; do { f = firstNames(n)[Math.floor(r() * firstNames(n).length)]; l = lastNames(n)[Math.floor(r() * lastNames(n).length)]; } while (W.ps.some(p => p.l === l && (p.f === f || k < 12)) && ++k < 40);
  const a = young ? 18 + Math.floor(r() * 2.4) : 18 + Math.floor(r() * 20), top = 45 + r() * 50, s = young ? 18 + r() * 24 : Math.max(15, top - Math.max(0, 25 - a) * (1.2 + r() * 2.2) - r() * 6);
  const p = { i: W.next++, f, l, n, a, q: young ? Math.floor(r() * 12) : Math.round(Math.max(0, a - 17 - r() * 5) * (38 + r() * 34)), s: +s.toFixed(1), g: Math.round(Math.max(top, s)), t: KINDS[Math.floor(r() * KINDS.length)], m: '', c: PAINTS[Math.floor(r() * PAINTS.length)], v: young ? 0 : Math.max(0, Math.min(TOP, Math.floor((s - 26) / 11 + r() * 2 - .6))), k: 'P', e: Math.round(300 + r() * 1800), w: 0, r: [], o: 0, fa: young ? +(top / 40).toFixed(1) : 0 }; p.m = ride(p, r); HUM.nueva(p); return p;
}
/** Coche acorde con la categoría a la que llega un piloto. */
function suit(p, r) { const L = fit(p.k); if (L.includes(p.m)) return; p.m = ride(p, r); }
/** Coche que toca por el puesto en la clasificación, de 0 (el último) a 1 (el líder): cuanto más arriba, mejor coche y con más piezas. */
const share = (pos, n) => n > 1 ? 1 - (pos - 1) / (n - 1) : 1, seat = (k, q) => { const L = rated(k); return L[Math.round(Math.max(0, Math.min(1, q)) * (L.length - 1))]; }, kitFor = q => Math.max(0, Math.min(TOP, Math.round(.6 + q * (TOP - .6))));
/** Reparte los coches de cada categoría según la clasificación, con algo de azar: siempre hay quien corre por encima o por debajo de lo que lleva. */
function align(W, abs, r) { for (const { id } of CLASSES) { const R = ranking(W, abs, null, id); for (const { p, pos } of R) { const q = share(pos, R.length) + (r() - .5) * .16; p.m = seat(id, q); p.v = kitFor(q + (r() - .5) * .2); } } }
/** Coche equivalente del otro catálogo: siempre el mismo para el mismo piloto. */
const twin = (i, k) => { const L = fit(k), r = seq(i * 6151 + k.charCodeAt(0) * 17); return some(L, r); };
/** Pone a todo el mundo coches del catálogo que está activo. Cada piloto recuerda el del otro, así que volver atrás los deja como estaban. */
export function recast(W) {
  const off = m => isReal(m) !== realOn(), gone = new Set((realOn() ? MADE_IDS : REAL_IDS).map(m => CARS[m].name)); /* todos los del otro catálogo: una noticia puede hablar de un coche que ya no lleva nadie */ for (const p of W.ps) if (off(p.m)) { const was = p.m; p.m = p.x && CARS[p.x] && !off(p.x) && hpOf(p.x) <= catOf(p.k).max ? p.x : twin(p.i, p.k); p.x = was; }
  for (const R of Object.values(W.rec)) for (const c of CLASSES) { const h = R[c.id]; if (h && off(h.m)) { const was = h.m; h.m = h.x && CARS[h.x] && !off(h.x) ? h.x : W.ps.find(p => p.i === h.i && p.k === c.id)?.m || twin(h.i, c.id); h.x = was; } }
  W.news = W.news.filter(n => ![...gone].some(q => n.x?.includes(q) || n.t.includes(q))); return W;
}
// ---------- calendario: un torneo de tres carreras cada dos semanas, cada uno en un país ----------
const VENUES = Object.keys(homeOf), STREETS = URBAN.map(u => u.id), EVERY = [...VENUES, ...STREETS], OTHER = Object.keys(TRACKS).filter(id => TRACKS[id].base); // OTHER: las variantes, que tienen récord cuando alguien mejora el de referencia // STREETS: las calles de ciudad; en Amateur no puntúan
const some = (L, r) => L[Math.floor(r() * L.length)];
/** Torneo de una semana absoluta en una categoría, o nada si esa semana no hay: {abs, n, cls, country, name, rounds}. Todas corren en el mismo país, cada una en sus circuitos (temporada.js). */
export function eventOf(abs, cls = 'P') { const n = eventAt(abs % YEAR); if (n < 0) return null; const c = COUNTRIES[n], r = seq(abs * 40503 + 11 + 'PTX'.indexOf(cls) * 977), [name, the] = TITLES[cls] || TITLES.P; return { abs, n: n + 1, cls, country: c.id, flag: c.flag, name: `${name} ${c.of}`, the: `${the} ${c.of}`, rounds: planOf(n, cls).map((t, i) => { const track = layoutFor(t, Math.floor(abs / YEAR) + n, cls); return { track, weather: abs === YEAR && !i ? 'despejado' : skyOf(track, abs, cls, r()) }; }) }; }
/** El trazado que toca: unos años el completo y otros una variante. En Amateur, la corta; más arriba, al revés o con chicanes. */
function layoutFor(id, turn, cls) { if (turn % 2 === 0) return id; return layoutsOf(id).slice(1).find(v => v.endsWith('-corta') === (cls === 'P')) || id; }
/** El primer torneo desde una semana. */
export const eventFrom = (abs, cls) => { for (let a = abs; ; a++) { const e = eventOf(a, cls); if (e) return e; } };
/** El próximo torneo de un país desde la semana `abs`; `ran`: el de esta semana ya se ha corrido. */
export function countryEvent(abs, id, ran, cls) { for (let a = abs + (ran ? 1 : 0); ; a++) { const e = eventOf(a, cls); if (e?.country === id) return e; } }
/** Fase de ascenso: la última semana del año, tres contrarrelojes en seco. Para subir a Turismos, en circuitos sencillos; para subir a Élite, en los difíciles y alguna ciudad. */
export function trialOf(abs, cls = 'P', down = false) { if (abs % YEAR !== YEAR - 1) return null; const r = seq(abs * 7001 + 3 + (cls === 'P' ? 0 : 501) + (down ? cls === 'X' ? 3307 : 1709 : 0)), L = (cls === 'P' ? VENUES : EVERY).filter(id => !TRACKS[id].rally && hardOf(id) < 50 === (cls === 'P')), out = []; while (out.length < 3) { const t = L.splice(Math.floor(r() * L.length), 1)[0]; if (!out.some(q => homeId(q.track) === homeId(t))) out.push({ track: t, weather: 'despejado' }); } return { abs, down, name: down ? 'Fase de descenso' : 'Fase de ascenso', the: down ? 'la fase de descenso' : 'la fase de ascenso', rounds: out }; }
// ---------- las limitaciones de la semana: tres carreras sueltas, tres torneos y tres retos ----------
/** Limitaciones que pueden salir en un escalón: P, para los coches con los que se empieza; T, de calle; X, los gordos. */
const rulesOf = k => RULE.pool(k, q => (k !== 'P' || q.cv <= catOf('P').max) && (q.cv >= RULE.FREE || strong(q).length >= (realOn() && !q.drive && !q.before && !q.min ? 1 : 2)) && clubCars(q).length >= (realOn() ? 2 : 3), hpOf);
/** La limitación que toca en la semana `abs`: se barajan todas y no se repite ninguna hasta que han salido las demás. `salt`: cada lista lleva su baraja; `used`: las que ya salen esa semana. */
function drawRule(k, abs, salt, used) { const L = rulesOf(k), n = L.length, turn = Math.floor(abs / n), r = seq(turn * 7349 + salt * 104729 + k.charCodeAt(0)), bag = [...L]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } const at = (abs % n + n) % n, q = [...bag.slice(at), ...bag.slice(0, at)].find(e => !used.has(RULE.ruleKey(e))) || bag[at]; used.add(RULE.ruleKey(q)); return q; }
/** Las nueve limitaciones de una semana: {loose, tours, dares}. En las sueltas y en los torneos, una para empezar, una de calle y una gorda; en los retos, una que solo pone un tope en el que cabe cualquier coche de Amateur, para que nadie se quede sin nada que correr, y dos al azar. */
const weeks = {}; export function rulesAt(abs) {
  return weeks[abs + '' + realOn()] ||= (() => { const used = new Set(), r = seq(abs * 69621 + 5), base = { cv: some(realOn() ? [110, 130, 150] : [100, 120, 130], r) }, draw = (k, salt) => drawRule(k, abs, salt, used); used.add(RULE.ruleKey(base)); const loose = [draw('P', 1), draw('T', 2), draw('X', 3)], tours = [draw('P', 4), draw('T', 5), draw('X', 6)], dares = [draw('T', 7), draw(r() < .5 ? 'T' : 'X', 8)]; dares.splice((abs % 3 + 3) % 3, 0, base); return { loose, tours, dares }; })();
}
const paved = L => L.filter(id => !TRACKS[id].rally), DIRT = ['pickup', 'todoterreno'];
/** Carreras sueltas de una semana, sin puntos: [{id, cv, lim, track, weather, cup}]. Una es por las calles de una ciudad. */
export function looseOf(abs) { const r = seq(abs * 2654435761 + 77), T = [...VENUES], names = LOOSE.map((_, i) => i), street = Math.abs(abs) % 3, take = (L, ok = () => true) => { const K = L.filter(ok), q = K[Math.floor(r() * K.length)]; L.splice(L.indexOf(q), 1); return q; }; return rulesAt(abs).loose.map((lim, i) => { const city = i === street, track = city ? some(STREETS, r) : take(T, id => i < 2 || !TRACKS[id].rally || DIRT.includes(lim.kind)); return { id: `s${abs}-${i}`, cv: lim.cv, lim, track, weather: skyOf(track, abs, 'T', r()), cup: city ? LOOSE.length + Math.floor(r() * STREET_CUPS.length) : take(names), ...(city ? { city } : {}) }; }); }
/** Torneos de una semana, de tres carreras y sin puntos: [{id, cv, lim, the, rounds}]. El primero, en circuitos sencillos; los de pick-up y todoterrenos acaban en tierra. */
export function toursOf(abs) { const r = seq(abs * 1103515245 + 401), free = [...VENUES], out = L => { const id = L[Math.floor(r() * L.length)]; free.splice(free.indexOf(id), 1); return id; }; return rulesAt(abs).tours.map((lim, i) => { const easy = paved(free).filter(id => hardOf(id) < 50), L = [0, 1, 2].map(k => out(k === 2 && DIRT.includes(lim.kind) ? free.filter(id => TRACKS[id].rally) : i ? paved(free) : easy.filter(id => free.includes(id)))); return { id: `t${abs}-${i}`, cv: lim.cv, lim, the: RULE.cupTitle(lim), rounds: L.map(track => ({ track, weather: skyOf(track, abs, 'T', r()) })) }; }); }
const STREET_CUPS = ['Gran Premio Urbano', 'Vuelta a la Ciudad', 'Premio de la Avenida'];
export const looseName = q => q.city ? `${STREET_CUPS[q.cup - LOOSE.length]} de ${TRACKS[q.track].name}` : LOOSE[q.cup];
export const LOOSE = ['Carrera de los Talleres', 'Nocturna del Polígono', 'Premio del Ayuntamiento', 'Carrera de la Vendimia', 'Desafío de Fin de Semana', 'Trofeo de la Peña Motor', 'Carrera Benéfica', 'Memorial Paco Lahoz'];
// ---------- clasificación ----------
/** Puntos que siguen valiendo en la semana `abs`: los de las últimas 52. Con `cls`, solo los ganados en esa categoría. */
export const sumOf = (r, abs, cls) => r.reduce((n, [w, p, c]) => w > abs - YEAR && w <= abs && (!cls || c === cls) ? n + p : n, 0);
/** Puntos que caducan al pasar a la semana `abs`. Con `cls`, solo los de esa categoría: los de otra ya no contaban. */
export const fading = (r, abs, cls) => r.reduce((n, [w, p, c]) => w === abs - YEAR && (!cls || c === cls) ? n + p : n, 0);
/** Lo que hizo el año pasado en el torneo de la semana `abs`: {pts, cls, place, lv}, o nada si no lo corrió. `place` y `lv` solo se guardan para ti. */
export const yearAgo = (r, abs) => { const q = r.find(q => q[0] === abs - YEAR); return q ? { pts: q[1], cls: q[2], place: q[3] || 0, lv: q[4] || 0 } : null; };
/** El peor puesto que, repetido en las tres carreras, da más de `n` puntos en ese nivel. 0: ni ganándolo todo. `size`: cuántos corren. */
export function placeFor(cls, lv, size, n) { for (let k = size; k; k--) if (3 * pointsFor(cls, k, lv) + extraFor(cls, k, lv) > n) return k; return 0; }
/** Tabla ordenada: [{p, pts, pos}]. Sin `cls`, la mundial con todos; con ella, la de esa categoría. Tú solo sales en la tuya, con 0 puntos si no has corrido. `me`: tu fila {i: 0, r, k, …}. */
export function ranking(W, abs, me, cls) { if (me && cls && me.k !== cls) me = null; const L = W.ps.filter(p => !cls || p.k === cls).map(p => ({ p, pts: sumOf(p.r, abs, cls) })); if (me) L.push({ p: me, pts: sumOf(me.r, abs, cls) }); L.sort((a, b) => b.pts - a.pts || (b.p.s || 0) - (a.p.s || 0) || a.p.i - b.p.i); const k = L.findIndex(q => !q.p.i); if (k >= 0 && !L[k].pts) L.push(L.splice(k, 1)[0]); L.forEach((q, i) => { q.pos = i + 1; }); return L; }
export const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
const say = (W, abs, k, t, x, img, who) => { W.news.unshift({ w: abs, k, t, x, img, ...(who ? { who } : {}) }); W.news.length = Math.min(W.news.length, 40); };
export const report = say;
// ---------- resultados simulados de las carreras que no corres ----------
/** Vuelta de carrera de un piloto: la que da su coche en ese circuito (potencia, peso, agarre) con sus manos de ese día, el tráfico y, a veces, un fallo. Los que tienen experiencia fallan menos. */
const pace = (W, p, q, r, pr = carOf(p).pr) => { const T = TEMPERS[p.t], k = handsOf(p, 'normal', r, q.track).k * (wetOf(q.weather) ? T.wet : 1); return lapOf(q.track, pr, k, W.arc) * HUM.lastre(p) * (1 + bell(r) * .0028 + (r() < .05 * T.err * (1.3 - expOf(p) / 125) ? .012 + r() * .03 : 0)); };
/** Vuelta que daría hoy un piloto sin nadie delante: sus manos de ese día con su coche. Los fallos y el tráfico los pone la carrera (simula.js). */
const limpio = (W, p, q, r, pr = carOf(p).pr) => lapOf(q.track, pr, handsOf(p, 'normal', r, q.track).k * (wetOf(q.weather) ? TEMPERS[p.t].wet : 1), W.arc) * slowed(q, p) * HUM.lastre(p);
/** Una carrera entre rivales, disputada vuelta a vuelta. Devuelve [[piloto, su tiempo medio por vuelta, puesto de salida], …] por orden de llegada, con el piloto de la vuelta rápida en `.fast`. `pr`: piloto → nota del coche, si no lleva el suyo. */
export function simulate(W, L, q, r = dice(W), pr) { const n = 6, { orden, fast } = corre(L.map(p => ({ p, lap: limpio(W, p, q, r, pr?.get(p)), T: TEMPERS[p.t], sale: startOf(p) / 100, xp: expOf(p) / 100 })), r, { n, mojado: wetOf(q.weather) }), O = orden.map(e => [e.p, e.t / n, e.de]); O.fast = fast; return O; }
const wetOf = w => ['lluvia', 'tormenta', 'cambiante', 'nieve'].includes(w);
/** ¿Lleva un juego de lluvia? En Amateur, la mitad larga corre con lo que tiene puesto; en Turismos casi todos lo llevan y en Élite, todos. */
export const wetsOf = p => own(p.i, 61) < ({ P: .45, T: .9 }[p.k] ?? 1);
/** Reparte una lista ya ordenada en cats de doce. */
export function split(L) { const out = []; for (let i = 0; i < L.length; i += GRID) out.push(L.slice(i, i + GRID)); return out; }
/** Inscritos de una categoría en un torneo, por cats según la clasificación: los doce primeros en la 1, los doce siguientes en la 2… Siempre un múltiplo de doce, contigo dentro. Faltan los que están de baja o sin coche y, por turnos, unos cuantos más, sobre todo de los que corren por gusto. `me`: tu fila, si corres; en las listas eres 0. `sure`: pilotos que no fallan, como tu rival. `now`: la semana de la clasificación que se mira. */
export function groups(W, abs, cls, me, sure = [], now = abs) {
  const r = seq(abs * 31 + cls.charCodeAt(0) * 977 + 5), mio = me?.k === cls ? 1 : 0, all = W.ps.filter(p => p.k === cls).map(p => [p, r() + AMB.ser(p).amb * .22 + (sure.includes(p.i) ? 9 : 0)]), L = all.filter(([p]) => !HUM.falta(p, abs)).sort((a, b) => b[1] - a[1]), n = Math.min(Math.floor((all.length + mio) * .87 / GRID), Math.floor((L.length + mio) / GRID)) * GRID, go = new Set(L.slice(0, Math.max(GRID, n) - mio).map(q => q[0]));
  return split(ranking(W, now, me, cls).filter(q => !q.p.i || go.has(q.p)).map(q => q.p.i ? q.p : 0));
}
/** Tu nivel dentro de un reparto, desde 1. */
export const levelIn = G => G.findIndex(L => L.includes(0)) + 1;
/** Un torneo con la cat en el nombre: Torneo de España 6 cat. */
export const named = (ev, lv) => ({ ...ev, lv, name: `${ev.name} ${lv} cat`, the: `${ev.the} ${lv} cat` });
/** Si la vuelta rápida de una carrera vale como récord, se apunta. `cls`: la categoría en la que se hizo. */
function record(W, abs, p, track, cls, r, pr) { const t = quick(W, p, track, r, pr); if (setRecord(W.rec, track, cls, holder(p, t), W.arc, W.lv)) { (W.fell ||= []).push([track, p, t, cls]); H.logRecord(W.h, abs, track, cls, p, t); } }
/** Tres carreras de una cat sin ti: [{p, pts, places}] ordenado por puntos. Entre carrera y carrera, cada uno arregla el coche como puede. En `.d`, cómo fue: [puntos de ventaja, carreras que ganó el campeón, abandonos, carreras]. */
export function playGroup(W, L, ev, cls, lv) {
  const T = L.map(p => ({ p, pts: 0, places: [] })), r = dice(W); let out = 0; for (const [n, q] of ev.rounds.entries()) { if (n) HUM.boxes(L, ev.abs, n); const O = simulate(W, L, q, r), F = HUM.carrera(O, ev.abs, n, L); out += F.out; if (!wetOf(q.weather) && r() < .5) record(W, ev.abs, O.fast, q.track, cls, r); F.forEach(([p], i) => { const e = T.find(t => t.p === p); e.pts += pointsFor(cls, i + 1, lv); e.places.push(i + 1); }); }
  T.sort((a, b) => b.pts - a.pts || Math.min(...a.places) - Math.min(...b.places) || a.places.at(-1) - b.places.at(-1)); T.d = [T[0].pts - (T[1]?.pts || 0), T[0].places.filter(k => k === 1).length, out, ev.rounds.length]; return T;
}
/** Reparte los puntos y el dinero de un grupo ya ordenado. Lo tuyo (p = 0) lo lleva carrera.js. */
function award(W, abs, cls, T, lv) { HUM.general(T.map(e => e.p), abs, W.cuenta || (T.some(e => !e.p) ? (p, k, t, x) => say(W, abs, k, t, x, 'car', p.i) : null)); T.forEach((e, i) => { e.extra = extraFor(cls, i + 1, lv); e.total = e.pts + e.extra; if (!e.p) return; e.p.r.push([abs, e.total, cls]); e.p.e += Math.round(PURSE[cls] * bolsa(lv, cls) * (SHARE[i] || 0) * (cls === 'X' ? tiron(W, e.p.i, cls, abs) : 1) / 10) * 10; if (!i) e.p.w++; e.p.q = (e.p.q || 0) + 3; e.p.s = Math.min(99, e.p.s + (i < 3 ? .3 : .12)); const n = T.length, d = i < 3 ? RENOWN.win[i] : i < n / 2 ? RENOWN.top : i >= n - 3 ? RENOWN.miss : 0; renown(e.p, d * (d > 0 ? RENOWN.cls[cls] / Math.max(1, lv || 1) ** .75 : 1)); }); return T; }
/** Torneo entero de una categoría. `mine`: tu nivel ya corrido, si has ido. Devuelve los niveles, cada uno con su clasificación. */
export function playEvent(W, ev, cls, G, mine, quiet) { const me = levelIn(G), out = G.map((L, i) => award(W, ev.abs, cls, i + 1 === me && mine ? mine : playGroup(W, L, ev, cls, i + 1), i + 1)); if (mine) { W.done = ev.abs; W.did = cls; } if (!quiet) out.forEach((T, i) => noteResult(W, ev.abs, { k: 'gp', c: cls, n: named(ev, i + 1).name, t: ev.rounds[2].track, T: T.map(e => e.p), d: T.d })); return out; }
// ---------- resultados de la semana: todas las carreras, las corras tú o no ----------
/** Apunta cómo ha quedado una carrera. {k: clase (gp, fase, premio, suelta, torneo, reto, copa), c: categoría, n: nombre, t: circuito, T: pilotos en orden, con 0 si eres tú}. `d`: cómo ganó: en una sola carrera, [segundos que le sacó al segundo, puesto de salida, abandonos]; en varias, [puntos de ventaja, carreras ganadas, abandonos, carreras]. Se guarda el podio, `d` y tu puesto. */
export function noteResult(W, abs, { k, id, c, n, t, T, d, me = T.findIndex(p => !p) + 1 }) { if (W.hoy?.w !== abs) W.hoy = { w: abs, L: [] }; W.hoy.L.push({ k, ...(id ? { id } : {}), c, n, t, top: T.slice(0, 3).map(p => p ? [p.i, shortOf(p), p.n] : [0]), ...(d ? { d } : {}), ...(me ? { me } : {}) }); }
const okRow = q => q && catOf(q.c) && TRACKS[q.t] && typeof q.n === 'string' && Array.isArray(q.top) && q.top.length > 0 && q.top.every(e => Array.isArray(e) && Number.isInteger(e[0]) && (!e[0] || typeof e[1] === 'string' && NATIONS.includes(e[2]))), safe = s => String(s).replace(/[<>&"]/g, '').slice(0, 60);
function cleanResults(W) { for (const k of ['hoy', 'res']) { const q = W[k]; if (!q || !Number.isFinite(q.w) || !Array.isArray(q.L)) { delete W[k]; continue; } W[k] = { w: q.w, L: q.L.filter(okRow).slice(0, 90).map(e => ({ k: safe(e.k), ...(e.id ? { id: safe(e.id) } : {}), c: e.c, n: safe(e.n), t: e.t, top: e.top.slice(0, 3).map(p => p[0] ? [p[0], safe(p[1]), p[2]] : [0]), ...(Array.isArray(e.d) && e.d.length > 2 && e.d.length < 5 && e.d.every(Number.isFinite) ? { d: e.d } : {}), ...(Number.isInteger(e.me) && e.me > 0 ? { me: e.me } : {}) })), ...(k === 'hoy' && Array.isArray(q.a) ? { a: q.a.filter(e => Array.isArray(e) && Number.isInteger(e[0]) && Number.isInteger(e[1])) } : {}) }; } if (!Array.isArray(W.fin) || !W.fin.every(e => Array.isArray(e) && Number.isInteger(e[0]) && Number.isInteger(e[1]) && catOf(e[2]))) delete W.fin; }
/** Lo que reparten las pruebas que no puntúan frente a un torneo, por carrera, y lo que se aprende en ellas. Ajustado para que, con todas pagando de verdad, los rivales ganen y mejoren al ritmo de siempre (tools/medir-parrillas.mjs). */
const PAGA = .2, APRENDE = .55, BOTE = { P: [100, 150], T: [250, 500], X: [500, 1000, 1500] }; /** Lo que cuenta, como mucho, que costó un coche ganado al revenderlo: lo mismo para ti (premios.js) y para los rivales. */ export const REVENTA = { P: 2000, T: 4000, X: 8000 };
const vistos = new WeakMap(), SOBRA = 6;
/** Lo que le pagan a quien lo gana todo en Amateur y no sube, o en Élite, donde ya no hay a dónde subir, de .5 a 1: desde el séptimo torneo de nivel 1 ganado en un año, un 6 % menos por cada uno (un 10 % en Élite). Igual para ti (`i` = 0) que para los rivales. En Amateur no toca los torneos que puntúan; en Élite, sí. */
export function tiron(W, i, k, abs) {
  if (k === 'T') return 1; let q = vistos.get(W); if (q?.abs !== abs || q.g !== W.h.g || q.n !== W.h.g.length) { q = { abs, g: W.h.g, n: W.h.g.length, T: new Map() }; for (const g of W.h.g) if (g[1] !== 'T' && !(g[4] > 1) && g[0] > abs - YEAR && g[0] <= abs) q.T.set(g[1] + g[2], (q.T.get(g[1] + g[2]) || 0) + 1); vistos.set(W, q); }
  return Math.max(.5, 1 - Math.max(0, (q.T.get(k + i) || 0) - SOBRA) * (k === 'X' ? .1 : .06));
}
/**
 * Lo que se llevan los rivales de una prueba que no puntúa, la corras tú o no: dinero, carreras, oficio, fama, y el coche si era el premio. `T`: los pilotos en orden, con 0 si eres tú; `e`: {k, c: categoría, n: carreras, bet: lo que apuesta cada uno, premio: {id, t}}.
 */
export function pagan(W, abs, e, T, tell = (k, t, x, img, i) => say(W, abs, k, t, x, img, i)) {
  const n = e.n || 1; T.forEach((p, i) => { if (!p) return; p.q = (p.q || 0) + n; p.s = Math.min(99, p.s + (i < 3 ? .06 : .03) * APRENDE * n); if (!e.bet) p.e += Math.round(PURSE[e.c] * PAGA * n * (SHARE[i] || 0) * tiron(W, p.i, p.k, abs) / 10) * 10; else p.e = Math.max(0, p.e + (!i ? e.bet * (T.length - 1 - (T.length > 2)) : i === 1 && T.length > 2 ? 0 : -e.bet)); if (!i && T.length > 2) renown(p, RENOWN.top * (e.k === 'suelta' ? .5 : 1)); });
  const p = T[0], q = e.premio; if (!p || !q || !CARS[q.id]) return; const v = q.t ? 4 : 0, L = ladder(q.id, p.k), vale = Math.min(WORTH(q.id) * .5, REVENTA[e.c]) * (q.t ? .8 : .6), mejor = hpOf(q.id) <= catOf(p.k).max && L[v].pr > carOf(p).pr * 1.02;
  if (mejor) { p.e += Math.round(WORTH(p.m) * .5 / 10) * 10; cambia(W, abs, p, q.id, 'premio', v); } else { p.e += Math.round(vale / 10) * 10; HUM.apunta(p, abs, 'vendido', q.id); } tell('coche', `${nameOf(p)} gana un ${CARS[q.id].name}`, mejor ? 'Se lo lleva de premio, deja el suyo y correrá con él desde ahora.' : `Era el premio de la carrera. Como el suyo le va mejor, lo vende por ${Math.round(vale / 10) * 10} €.`, 'car', p.i);
}
/** Los rivales que han corrido contigo una prueba que no puntúa: cobran, aprenden y gastan sus acciones de la semana. */
export function conmigo(W, abs, e, T) { pagan(W, abs, e, T); if (W.hoy?.w === abs) (W.hoy.a ||= []).push(...T.filter(Boolean).map(p => [p.i, e.n > 1 ? 2 : 1])); }
// ---------- récords: la mejor vuelta de cada circuito en cada categoría ----------
/** Ficha de un récord: {t: tiempo, i: piloto (0, tú), n: nombre, c: bandera, m: coche}. */
export const holder = (p, t) => ({ t: +t.toFixed(3), i: p.i, n: shortOf(p), c: p.n, m: p.m });
/** Apunta una vuelta si mejora el récord. Dice si lo ha hecho. */
export function setRecord(rec, track, cls, h, arc, level) { if (!(h.t > 5) || h.t >= recordOf(rec, track, cls, arc, level).t) return false; (rec[track] ||= {})[cls] = h; return true; }
/** Lo que hay que bajar para tener el récord de un circuito: [columna de records.json, cuánto se alarga en realista y en arcade: en arcade, los rivales solo exprimen el coche desde Difícil]. En Difícil es la vuelta al límite del mejor coche de la categoría; en Élite, la de los rivales de Élite, que aún van más rápido. */
const BAR = { easy: [0, 1.045, 1.07], normal: [0, 1.015, 1.04], hard: [0, 1, 1], elite: [1, 1, 1] }, GENUINE_K = { P: 1, T: 1.055, X: 1.055 };
export const limitLap = (track, cls, arc, level) => { const q = BAR[level] || BAR.normal, i = 'PTX'.indexOf(cls), at = j => TOPE[track][j][q[0] + (arc ? 2 : 0)] * q[arc ? 2 : 1]; return realOn() ? Math.min(at(i) * GENUINE_K[cls], at(0) * (1 - i * .005)) : at(i); };
/** Récord de partida de un circuito fuera del modo carrera: siempre el mismo para cada dificultad. */
export const firstMark = (track, cls, arc, level) => { const q = reference(track, cls, arc); return { ...q, t: +(limitLap(track, cls, arc, level) * (1 + q.t % 1 * .006)).toFixed(3) }; };
/** Tiempo con el que se miden las medallas de la prueba contra el fantasma: una buena vuelta, sin llegar al récord. */
export function reference(track, cls, arc) { const r = seq([...track].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) + cls.charCodeAt(0) * 7919), c = NATIONS[Math.floor(r() * NATIONS.length)], m = realOn() ? { P: ['p206', 'clio', 'ibiza', 'c3'], T: ['punto', 'corsa', 'mini'], X: ['delta', 'mini'] }[cls] : fit(cls).slice(-12), car = m[Math.floor(r() * m.length)]; return { t: +lapOf(track, ladder(car, cls)[TOP].pr, .89 + r() * .03, arc).toFixed(3), i: -1, n: `${some(firstNames(c), r)[0]}. ${some(lastNames(c), r)}`, c, m: car }; }
export const recordOf = (rec, track, cls, arc, level) => rec?.[track]?.[cls] || firstMark(track, cls, arc, level);
/** Lo mismo fuera del modo carrera, donde la dificultad se cambia cuando se quiere: manda la marca más rápida, la apuntada o la de partida. */
export const freeRecord = (rec, track, cls, arc, level) => { const h = rec?.[track]?.[cls], q = firstMark(track, cls, arc, level); return h && h.t < q.t ? h : q; };
/** Cambia la dificultad de un mundo: los récords de los rivales suben o bajan con ella; los tuyos no se tocan. */
export function setLevel(W, level) { const was = W.lv || 'normal'; if (!BAR[level] || was === level) return; for (const [track, R] of Object.entries(W.rec)) for (const c in R) if (R[c].i) R[c].t = +(R[c].t * limitLap(track, c, W.arc, level) / limitLap(track, c, W.arc, was)).toFixed(3); W.lv = level; }
/** Los récords de una partida de antes de la 1.19.1 eran más lentos de lo que se corre: los que no llegan a la vuelta al límite se cambian por los de los mejores pilotos. También los tuyos; tu mejor vuelta se guarda en `laps`. */
export function hardRecords(W, laps) { const F = firstRecords(W); for (const [track, R] of Object.entries(W.rec)) for (const c in R) { const h = R[c]; if (h.t <= limitLap(track, c, W.arc, W.lv) * 1.006) continue; if (!h.i && laps && !(laps[track] <= h.t)) laps[track] = h.t; if (F[track]) R[c] = F[track][c]; else delete R[c]; } for (const t in W.rec) if (!Object.keys(W.rec[t]).length) delete W.rec[t]; W.tope = 3; }
const EASED = 1.007; // lo que se alargó la vuelta al límite en Élite, de media en los 104 circuitos (tools/records.mjs)
/** En la 1.19.2 Élite bajó un 15 %: en una partida en Élite, los récords de los rivales de antes ya no los alcanzaría nadie. Se alargan lo que ha bajado la dificultad; los tuyos no se tocan. */
function easeElite(W) { if (W.lv === 'elite') for (const R of Object.values(W.rec)) for (const c in R) if (R[c].i) R[c].t = +(R[c].t * EASED).toFixed(3); W.tope = 2; }
/** En la 1.22.2 los rivales de Élite dejan de llevar más agarre y más motor que tú: la vuelta al límite se alarga, de media en los 104 circuitos, esto por categoría en [realista, arcade]. Lo mismo que arriba: los récords de los rivales, con ella; los tuyos no se tocan. */
const PAREJOS = { P: [1.019, 1.016], T: [1.013, 1.016], X: [1.014, 1.013] };
function igualaElite(W) { if (W.lv === 'elite') for (const R of Object.values(W.rec)) for (const c in R) if (R[c].i) R[c].t = +(R[c].t * PAREJOS[c][W.arc ? 1 : 0]).toFixed(3); W.tope = 3; }
/** Vuelta buena de un piloto en una carrera que no has visto. Los mejores, con los mejores coches, rozan el récord y a veces lo bajan un poco; nadie lo baja de golpe. */
const TOPPR = { P: 401, T: 833, X: 1199 }; const quick = (W, p, track, r, pr = carOf(p).pr) => { const k = handsOf(p, 'normal', r).k, z = seq(W.seed + p.i * 7919 + Math.round(k * 1e6)); return limitLap(track, p.k, W.arc, W.lv) * (1 + Math.max(0, lapOf(track, pr, k, W.arc) / lapOf(track, TOPPR[p.k], .955, W.arc) - 1) * .6) * (.975 + z() * .035); };
/** Récords de un mundo nuevo: los tienen los que mandan en cada categoría, y son vueltas al límite de verdad, no calculadas (records.json). */
function firstRecords(W) { const rec = {}, r = seq(W.seed ^ 0x5bd1e995); for (const { id } of CLASSES) { const best = W.ps.filter(p => p.k === id).sort((a, b) => b.s + carOf(b).pr * .3 - a.s - carOf(a).pr * .3).slice(0, 9); for (const track of EVERY) { let h = null, near = 1e9; for (const p of best) { const t = lapOf(track, ladder(p.m, id)[TOP].pr, handsOf(p, 'normal', () => .7 + r() * .3).k, W.arc), like = t * (.98 + r() * .04); /* cada uno tiene sus circuitos */ if (like < near) { near = like; h = p; } } (rec[track] ||= {})[id] = holder(h, limitLap(track, id, W.arc, W.lv) * (1 + r() * .006)); } } return rec; }
/** Récord de un coche que ya no cabe en la categoría en la que se hizo: pasa a la de arriba, si allí también vale. */
const rise = L => { const h = L.P; if (hpOf(h.m) <= SMALL[+isReal(h.m)]) return; delete L.P; if (!L.T || h.t < L.T.t) L.T = h; };
export function cleanRecords(raw) { const out = {}, ours = new Set([...EVERY, ...OTHER]); /* en el orden en que estaban: los de las variantes nacen según se corren */ for (const track of Object.keys(raw || {}).filter(t => ours.has(t))) for (const id of Object.keys(raw[track] || {}).filter(k => catOf(k))) { const h = raw[track][id]; if (h && Number.isFinite(h.t) && h.t > 5 && Number.isInteger(h.i) && typeof h.n === 'string' && NATIONS.includes(h.c) && CARS[h.m]) (out[track] ||= {})[id] = { t: h.t, i: h.i, n: h.n.replace(/[<>&"]/g, '').slice(0, 30), c: h.c, m: h.m, ...(CARS[h.x] ? { x: h.x } : {}) }; } for (const L of Object.values(out)) if (L.P) rise(L); return out; }
// ---------- fase de ascenso ----------
/** Tiempos de un circuito según los puntos del coche: los tres medidos de siempre y, para los coches gordos, las vueltas al límite de los mejores de Turismos y de Élite (records.json). Sin ellos, a un coche de 1200 PR le salían vueltas diez segundos más rápidas de lo que da de verdad. */
const curves = {}, FAST = [820, 1170], HARDK = .954, curve = (track, arc) => curves[track + !!arc] ||= (() => { const R = [...(arc ? ARCADE : REAL)[track]]; FAST.forEach((pr, i) => R.push([pr, Math.min(R.at(-1)[1] - .01, TOPE[track][i + 1][arc ? 2 : 0] * (HARDK * (arc ? PUSH : 1) / .84) ** HANDS)])); return R; })();
/** Mejor vuelta que haría un piloto en un circuito: sale de vueltas de verdad de la IA (tools/circuitos.mjs medir), corregidas por su coche y sus manos. `arc`: en la conducción arcade se va más deprisa y tiene su propia tabla. */
export function lapOf(track, pr, k, arc) { const R = curve(track, arc), i = pr < R[1][0] ? 0 : pr < R[2][0] ? 1 : pr < R[3][0] ? 2 : 3, [a, b] = [R[i], R[i + 1]], t = a[1] + (b[1] - a[1]) * (pr - a[0]) / (b[0] - a[0]); return t * (1 + Math.max(0, 308 - pr) * .0014) * (.84 / k) ** HANDS; }
export const HANDS = .33; // medido: el tiempo baja con la raíz cúbica del agarre que se usa
/** Los 25 primeros de una categoría. En la lista, 0 eres tú. */
export const finalists = (W, abs, cls, me) => ranking(W, abs, me?.k === cls ? me : null, cls).slice(0, CUT).filter(q => q.pts > 0).map(q => q.p.i ? q.p : 0);
/** Los que se juegan bajar: los 25 últimos, menos quien ya va a la fase de ascenso. En la lista, 0 eres tú. */
export const strugglers = (W, abs, cls, me) => { if (!prevCat(cls)) return []; const R = ranking(W, abs, me?.k === cls ? me : null, cls); return R.slice(-CUT).filter(q => !nextCat(cls) || q.pos > CUT || !q.pts).map(q => q.p.i ? q.p : 0); };
/** Tiempos de un piloto en los tres circuitos: siempre los mismos para una temporada y una dificultad. */
/** Las vueltas de la fase de ascenso también valen como récord. */
export function trialRecords(W, ev, cls, L) { ev.rounds.forEach((q, i) => { for (const e of L) if (e.p && setRecord(W.rec, q.track, cls, holder(e.p, e.times[i]), W.arc, W.lv)) H.logRecord(W.h, ev.abs, q.track, cls, e.p, e.times[i]); }); }
/** Cuánto se alarga una vuelta según el tiempo, en asfalto y en tierra: medido con la IA dando vueltas sola. */
const SLOW = { nieve: [1.11, 1.20], lluvia: [1.105, 1.33], tormenta: [1.13, 1.38], niebla: [1.06, 1.11], cambiante: [1.055, 1.11], viento: [1.005, 1.01], calor: [1.006, 1.004] }, slowed = (q, p) => { const r = !!TRACKS[q.track].rally; return (SLOW[q.weather]?.[+r] || 1) * (p?.i && !r && !wetsOf(p) ? { lluvia: 1.03, tormenta: 1.05, cambiante: 1.012 }[q.weather] || 1 : 1); }; // con agua y en asfalto se lleva la goma de lluvia (node tools/run.mjs lluvia medir); quien no la tiene, algo más
/** Vuelta que da un coche de `pr` puntos en esa carrera con unas manos medias. Para la previsión. */
export const carLap = (q, pr, k, arc) => lapOf(q.track, pr, k, arc) * slowed(q);
/** A una sola vuelta todos dan lo mejor que tienen y las manos separan menos que en carrera: el coche cuenta más. Con esto, un coche bastante peor que los demás rara vez sale el primero, y el orden tampoco es el de los coches. */
const UNA = .62;
/** Tiempos de los rivales en la clasificación de una carrera. `L`: [[piloto, PR del coche]]. */
export function gridTimes(q, L, level, arc, salt) {
  const K = L.map(([p]) => { const r = seq(salt * 131 + p.i * 7919); return [handsOf(p, level, r, q.track).k, r]; }), mid = K.reduce((n, e) => n + e[0], 0) / (K.length || 1);
  return L.map(([p, pr], i) => { const [k0, r] = K[i], T = TEMPERS[p.t], k = timed(mid + (k0 - mid) * UNA, level) * (wetOf(q.weather) ? T.wet : 1) * (arc && hardish(level) ? PUSH : 1); return +(carLap(q, pr, k, arc) * HUM.lastre(p) * (1 + bell(r) * .002 + (r() < .06 * T.err ? .01 + r() * .015 : 0))).toFixed(3); });
}
/** Mejor vuelta de siempre de un piloto en un circuito: su récord, si lo tiene, o la que le corresponde por su nivel y su coche, nunca mejor que el récord. */
export function bestLap(W, p, track) { const me = W.ps.find(q => q.i === p.i) || p, R = W.rec[track] || {}, own = Object.values(R).filter(r => r?.i === me.i).map(r => r.t); if (own.length) return Math.min(...own); const r = seq([...track].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) + me.i * 7919), t = lapOf(track, carOf(me).pr, handsOf(me, 'normal', r).k, W.arc) * (1 + r() * .012); return +Math.max(t, (R[me.k]?.t || 0) + .05 + r() * .5).toFixed(3); }
const SHARP = 1.085; // lo que bajan el tiempo los rivales en Élite por saber lo que aguanta su coche (pilotaje.js), contado como manos (tools/medir-elite.mjs)
/** En difícil van tan cerca del límite que un poco más de manos ya casi no baja el tiempo: con esto las vueltas calculadas son las que hacen de verdad en pista (tools/niveles.mjs). */
/** La vuelta rápida normal de un piloto con su coche, sin días buenos ni malos. */
export const expectLap = (q, p, level, arc) => carLap(q, rigOf(p, level).pr, timed(handsOf(p, level, () => .5, q.track).k, level) * (wetOf(q.weather) ? TEMPERS[p.t].wet : 1) * (arc && hardish(level) ? PUSH : 1), arc) * HUM.lastre(p);
export const timed = (k, level) => hardish(level) ? (.94 + (k - .98) * .7) * (level === 'elite' ? SHARP : 1) : k;
export function trialTimes(ev, p, level = 'normal', arc) { const r = seq(ev.abs * 131 + p.i * 7919); return ev.rounds.map(q => +(lapOf(q.track, rigOf(p, level).pr, timed(handsOf(p, level, r, q.track).k, level) * (arc && hardish(level) ? PUSH : 1), arc) * (1 + (r() < .05 * TEMPERS[p.t].err ? .012 + r() * .015 : 0))).toFixed(3)); }
/** Cierra el año: los 10 más rápidos de cada fase de ascenso suben y los 10 más lentos de cada fase de descenso bajan. `mine`: {cls, times, down} si has corrido. Devuelve la tabla de la tuya. Si te tocaba la de descenso y no la has corrido, bajas: queda en `me.fell`. */
export function promote(W, abs, me, mine, level) {
  const r = dice(W), up = [], down = [], tables = {}, cierre = mine ? CLASSES.flatMap(c => ranking(W, abs, me, c.id).map(q => [q.p.i, q.pos, c.id])) : null, timed = (ev, L, own) => L.map(p => { const times = p ? trialTimes(ev, p, mine ? level : 'normal', W.arc) : own; return { p, times, sum: times.reduce((n, t) => n + t, 0) }; }).sort((a, b) => a.sum - b.sum); W.asc = abs; delete W.gen; const campeon = {}; for (const c of CLASSES) { const R = ranking(W, abs, me, c.id); campeon[c.id] = R[0]?.pts ? R[0].p.i : -1; for (const q of R.slice(0, 10)) if (q.pts) { if (q.p.i) { q.p.e += Math.round(premioGeneral(c.id, q.pos) * (c.id === 'X' ? tiron(W, q.p.i, 'X', abs) : 1) / 10) * 10; renown(q.p, GENERAL.fa[q.pos - 1]); } else W.gen = [abs, c.id, q.pos]; } H.logSeason(W.h, abs, c.id, R); } H.trim(W.h, abs, new Set(W.ps.map(p => p.i)));
  const noteTrial = (ev, c, T, own = true) => noteResult(W, abs, { k: 'fase', c, n: ev.name, t: ev.rounds[2].track, T: T.map(e => e.p), ...(own ? {} : { me: 0 }) });
  for (const cls of ['P', 'T']) { const ev = trialOf(abs, cls), T = timed(ev, finalists(W, abs, cls, mine?.cls === cls && !mine.down ? me : null), mine?.times); if (!mine?.down) tables[cls] = T; trialRecords(W, ev, cls, T); noteTrial(ev, cls, T); up.push(...T.filter((e, i) => i < UP || (e.p ? e.p.i : 0) === campeon[cls]).map(e => [e.p, nextCat(cls).id])); } // el campeón de la general sube aunque tenga un mal día
  for (const cls of ['X', 'T']) { const ev = trialOf(abs, cls, true), own = mine?.down && mine.cls === cls ? mine.times : null, T = timed(ev, strugglers(W, abs, cls, me), own || [Infinity]); if (own) tables[cls] = T; trialRecords(W, ev, cls, T); noteTrial(ev, cls, T, own); for (const e of T.slice(-UP)) { if (e.p) down.push([e.p, prevCat(cls).id]); else if (!own) me.fell = cls; } }
  const last = Object.fromEntries(['T', 'X'].map(c => [c, ranking(W, abs, null, c).map(q => q.p).reverse()]));
  for (const [p, k] of up) if (p) { renown(p, RENOWN.up); p.e += AYUDA[k]; p.k = k; p.v = Math.max(1, p.v - 2); suit(p, r); if (p.z) delete p.z.ah; } for (const [p, k] of down) { renown(p, RENOWN.down); p.k = k; if (p.z) delete p.z.ah; p.v = Math.min(p.v, 4); suit(p, r); } const moved = new Set([...up, ...down].map(q => q[0]));
  for (const [c, to] of [['X', 'T'], ['T', 'P']]) { let n = W.ps.filter(p => p.k === c).length - sizeOf(W, c); for (const p of last[c]) { if (n < 1) break; if (moved.has(p)) continue; p.k = to; p.v = Math.min(p.v, 4); suit(p, r); moved.add(p); n--; } }
  for (const [p, k] of up) if (p) W.wk?.up.push({ i: p.i, to: k, by: '' }); for (const [p, k] of down) W.wk?.down.push({ i: p.i, to: k });
  for (const c of ['P', 'T']) { const L = up.filter(q => q[0] && q[1] === nextCat(c).id).map(q => q[0]); if (L[0]) say(W, abs, 'sube', `${nameOf(L[0])} asciende a ${nextCat(c).name}`, `Gana la fase de ascenso. También suben ${L.slice(1, 4).map(shortOf).join(', ')} y ${L.length - 4} más.`, 'car', L[0].i); }
  for (const c of ['X', 'T']) { const L = down.filter(q => q[1] === prevCat(c).id).map(q => q[0]).sort((a, b) => b.s - a.s); if (L[0]) say(W, abs, 'baja', `${nameOf(L[0])} baja a ${prevCat(c).name}`, `Se queda sin sitio en ${catOf(c).name} en la fase de descenso. También bajan ${L.slice(1, 4).map(shortOf).join(', ')} y ${L.length - 4} más.`, 'car', L[0].i); }
  if (cierre) W.fin = cierre; return mine ? tables[mine.cls] : null;
}
// ---------- el paso del tiempo ----------
const WINS = [(n, c, t) => [`${n} gana ${t}`, `Se lleva la general de ${c} con autoridad.`], (n, c, t) => [`Victoria de ${n}`, `Primero en ${t}, en la categoría ${c}.`], (n, c, t) => [`${n} no perdona`, `Suma los puntos grandes de ${c} en ${t}.`]];
/** Una semana de vida de todos. `more`: las demás pruebas de la semana, para saber cómo acaban las que no has corrido. Lo que pasa en todas queda en `W.res`. `abs`: la semana que termina; `quiet`: sin noticias (al crear el mundo); `me`: tu fila, para la fase de ascenso. */
export function live(W, abs, quiet, me, more = []) {
  if (me && catOf(me.k)) W.yo = me.k; let balances = null;
  const r = dice(W), tell = (...a) => quiet || say(W, abs, ...a), on = eventOf(abs); for (const c of CLASSES) ranking(W, abs, me, c.id).forEach(q => { if (q.p.i) q.p.o = q.pos; });
  const wk = { abs, gp: [], side: [], rec: [], buys: [], up: [], down: [], out: [], debut: [] }; Object.defineProperty(W, 'wk', { value: wk, enumerable: false, configurable: true, writable: true }); // lo que ha pasado esta semana, para la pantalla de resumen; no se guarda
  // de todo lo que les pasa, sale en las noticias lo de los conocidos y lo de quienes van cerca de ti
  const picks = [], mio = me && me.k; { const at = me ? ranking(W, abs, me, me.k).find(q => !q.p.i)?.pos || 0 : 0; Object.defineProperty(W, 'cuenta', { value: (p, k, t, x, v = 1) => { if (quiet) return; const near = p.k === mio && Math.abs((p.o || 999) - at) < 15, w = v * (near ? 3 : p.o && p.o <= 12 ? 1.6 : p.k === mio ? 1 : .5); if (w > 1.4) picks.push({ k, t, x, i: p.i, v: w }); }, enumerable: false, configurable: true, writable: true }); }
  if (on) for (const c of CLASSES) { const ev = eventOf(abs, c.id); if (W.done === on.abs && W.did === c.id) { const g = W.h.g.find(q => q[0] === abs && q[1] === c.id && !(q[4] > 1)); if (g) wk.gp.push({ cls: c.id, i: g[2], name: named(ev, 1).name, track: ev.rounds[2].track, pts: g[3] }); continue; } const best = playEvent(W, ev, c.id, groups(W, abs, c.id), null, quiet)[0]?.[0]; if (!best) continue; /* manda quien gana el nivel 1 */ H.logWin(W.h, abs, c.id, best.p, best.total); wk.gp.push({ cls: c.id, i: best.p.i, name: named(ev, 1).name, track: ev.rounds[2].track, pts: best.total }); const [t, x] = some(WINS, r)(nameOf(best.p), c.name, named(ev, 1).the); if (c.id !== 'P' || r() < .5) tell('gp', t, `${x} Suma ${best.total} puntos.`, r() < .5 ? 'car' : 'pista:' + ev.rounds[2].track, best.p.i); }
  sideRaces(W, abs, r, wk, more, tell); for (const [track, p, t, cls] of W.fell || []) { const e = W.ps.find(q => q.i === p.i); if (e) renown(e, RENOWN.rec); const k = wk.rec.findIndex(q => q.track === track && q.cls === cls); if (k >= 0) wk.rec.splice(k, 1); wk.rec.push({ track, cls, t, i: p.i }); }
  const fell = W.fell?.sort((a, b) => 'XTP'.indexOf(a[3]) - 'XTP'.indexOf(b[3]))[0]; delete W.fell; if (fell && r() < .6) tell('rec', `${nameOf(fell[1])} bate el récord de ${placeOf(fell[0])}`, `${clock(fell[2])} con su ${CARS[fell[1].m].name}, en ${catOf(fell[3]).name}.`, 'pista:' + fell[0], fell[1].i);
  const best = new Set(ranking(W, abs).slice(0, 40).map(q => q.p.i)); let told = 0; if (me?.pr) chase(W, abs, me, r, tell, wk);
  const final = AMB.lejos(abs) < 10, able = capaces(W), spot = new Map(CLASSES.flatMap(c => { const R = ranking(W, abs, null, c.id); return R.map(q => [q.p.i, share(q.pos, R.length)]); }));
  for (const p of W.ps) {
    p.s = +Math.max(10, Math.min(p.g, p.s + (p.a < 24 ? .16 : p.a < 31 ? .07 : p.a < 35 ? .01 : -.05) * (.4 + r() * 1.2))).toFixed(2); p.fa = +((p.fa || 0) * RENOWN.cool).toFixed(1); p.e += Math.round(40 + p.s * 2.2 + p.fa * RENOWN.cash + (best.has(p.i) ? 120 : 0)); p.r = p.r.filter(q => q[0] >= abs + 1 - YEAR); // los de hace un año justo ya no cuentan, pero se guardan para poder comparar
    const q = spot.get(p.i) ?? 0, cerca = final && p.o <= 45;
    if (p.v < TOP && p.e > PRICE[p.v + 1] * AMB.reserva(p) && r() < .07 * AMB.prisa(p, cerca)) { p.e -= PRICE[p.v + 1]; p.v++; if (best.has(p.i) && told++ < 1 && r() < .5) tell('pieza', `${nameOf(p)} mejora su coche`, `${CARS[p.m].name}: ${GAINS[p.v]}. Ya tiene ${carOf(p).hp} CV.`, 'car', p.i); }
    else { const c = AMB.coche(p, { L: rated(p.k), q, capaz: able.get(p.i) ?? .5, price: WORTH, final: cerca }, r); if (c) { const up = c.why !== 'vende' && c.why !== 'retira'; cambia(W, abs, p, c.m, c.why, Math.max(up ? 2 : 0, Math.min(p.v, kitFor(q)))); if (up && (best.has(p.i) || p.o && p.o <= 10)) tell('coche', `${nameOf(p)} se compra un ${CARS[c.m].name}`, `${AMB.PORQUE[c.why]} Pone ${c.c.toLocaleString('es-ES')} € de su bolsillo.`, 'car', p.i); else W.cuenta(p, 'coche', up ? `${nameOf(p)} se compra un ${CARS[c.m].name}` : `${nameOf(p)} ${c.why === 'vende' ? 'vende' : 'se queda sin'} su coche`, AMB.PORQUE[c.why], up ? 1 : .8); } }
  }
  HUM.semana(W, abs, W.cuenta); if (abs % YEAR !== YEAR - 1) metas(W, abs); let rotos = 0; for (const q of picks.sort((a, b) => b.v - a.v).filter(q => q.k !== 'averia' || ++rotos < 2).slice(0, 3)) tell(q.k, q.t, q.x, 'car', q.i); delete W.cuenta;
  if (abs % YEAR === YEAR - 1) { const fin = new Map(CLASSES.flatMap(c => ranking(W, abs, me, c.id).map(q => [q.p.i, { pos: q.pos, k: c.id }]))); if (W.asc !== abs) promote(W, abs, me); else for (const e of W.fin || []) fin.set(e[0], { pos: e[1], k: e[2] }); balances = fin; } delete W.fin;
  if (r() < .3) { const L = W.ps.filter(p => p.a > 30 && p.w + p.q > 60).map(p => [p, p.a * 1.4 - p.s * .3 + (p.o || 60) * .08 + r() * 26]).sort((a, b) => b[1] - a[1]); if (L[0]) { retire(W, L[0][0], abs, tell); fill(W, r, abs, tell, L[0][0]); } } // de vez en cuando alguien lo deja a mitad de temporada y corre el escalafón
  if ((abs + 1) % YEAR === 0) { for (const p of [...W.ps]) { p.a++; if (p.a > 41 || p.a > 35 && r() < (p.a - 34) * .07) { retire(W, p, abs, tell); fill(W, r, abs, tell, p); } } }
  fill(W, r, abs, tell); if (balances) { const nota = [], sitio = donde(W, abs + 1, me); AMB.balance(W, abs, balances, 'PTX', sitio, (p, k, t, x, v) => { const near = p.k === mio ? 1.5 : 1; nota.push([v * near * (p.o && p.o <= 12 ? 3 : 1) + (p.fa || 0) / 100, k, t, x, p.i]); }); if (!quiet) for (const [, k, t, x, i] of nota.sort((a, b) => b[0] - a[0]).slice(0, 3)) say(W, abs, k, t, x, 'car', i); }
  const first = ['tu', 'foe', 'copa', 'gp', 'rec', 'averia', 'equipo', 'vida', 'coche', 'sube', 'baja', 'joven', 'pieza', 'adios'], mine = W.news.filter(n => n.w === abs).sort((a, b) => first.indexOf(a.k) - first.indexOf(b.k)); W.news = [...mine, ...W.news.filter(n => n.w !== abs)]; if (W.hoy?.w === abs) { delete W.hoy.a; W.res = W.hoy; } delete W.hoy; return W; // lo más sonado de la semana, arriba
}
/** Lo bueno que es cada uno entre los de su categoría, de 0 a 1. */
const capaces = W => new Map(CLASSES.flatMap(c => { const L = W.ps.filter(p => p.k === c.id).sort((a, b) => levelOf(a) - levelOf(b)); return L.map((p, i) => [p.i, i / Math.max(1, L.length - 1)]); }));
/** Cómo está cada uno para ponerse una meta. */
const donde = (W, abs, me) => { const able = capaces(W), at = new Map(CLASSES.flatMap(c => { const R = ranking(W, abs, me, c.id); return R.map(q => [q.p.i, [q.pos, R.length]]); })); return p => { const [pos, n] = at.get(p.i) || [60, 120]; return { pos, n, capaz: able.get(p.i) ?? .5, cut: CUT, top: !nextCat(p.k), low: !prevCat(p.k) }; }; };
/** Se ponen una meta los que no la tienen: los que empiezan y los que acaban de cambiar de categoría. */
function metas(W, abs) { const L = W.ps.filter(p => !p.z?.me); if (!L.length) return; const f = donde(W, abs); for (const p of L) AMB.propone(p, f(p)); }
/** Un rival cambia de coche: queda en su diario y en el resumen de la semana. */
function cambia(W, abs, p, m, why, v) { const old = CARS[p.m].name; p.m = m; p.v = v; HUM.apunta(p, abs, ['vende', 'retira', 'premio'].includes(why) ? why : 'compra', m); HUM.anima(p, why === 'vende' || why === 'retira' ? -4 : 5); W.wk?.buys.push({ i: p.i, from: old, m, hp: carOf(p).hp, why }); }
const CATCH = .34; // probabilidad por semana
/** Los que van cerca de ti en la clasificación no se quedan de brazos cruzados: si tu coche es mejor que el suyo, buscan dinero y lo mejoran, o cambian de coche cuando ya no da más. */
function chase(W, abs, me, r, tell, wk) {
  const R = ranking(W, abs, me, me.k), my = R.findIndex(q => !q.p.i); let told = 0; for (const { p } of R.slice(Math.max(0, my - 20), my + 9)) {
    if (!p.i || carOf(p).pr >= me.pr * .985 || r() > CATCH) continue; const L = ladder(p.m, p.k), v = L.findIndex((q, i) => i > p.v && q.pr > L[p.v].pr + 2);
    if (v > 0) { p.v = v; p.e = Math.max(0, p.e - PRICE[v]); if (told++ < 1 && r() < .3) tell('pieza', `${nameOf(p)} no quiere quedarse atrás`, `${CARS[p.m].name}: ${GAINS[v]}. Va cerca de ti en la clasificación.`, 'car', p.i); }
    else if (r() < .35) { const old = p.m, B = rated(p.k).filter(m => ladder(m, p.k)[3].pr > L[p.v].pr); if (!B.length) continue; p.m = some(B, r); p.v = 3; p.e = Math.round(p.e * .5); wk.buys.push({ i: p.i, from: CARS[old].name, m: p.m, hp: carOf(p).hp }); if (told++ < 1) tell('coche', `${nameOf(p)} cambia de coche`, `Deja su ${CARS[old].name} y ficha un ${CARS[p.m].name} para no perderte de vista.`, 'car', p.i); }
  }
}
/** Alguien lo deja, y se anuncia siempre. */
function retire(W, p, abs, tell) { W.ps.splice(W.ps.indexOf(p), 1); W.wk?.out.push({ n: nameOf(p), c: p.n, a: p.a, w: p.w, q: p.q, cls: p.k }); tell('adios', `${nameOf(p)} se retira`, `Deja ${catOf(p.k).name} a los ${p.a} años, tras ${p.q} carreras${p.w ? ` y ${p.w} ${p.w === 1 ? 'victoria' : 'victorias'}` : ''}.`, 'pista:' + VENUES[p.i % VENUES.length]); }
/** Lo que cuesta ocupar una plaza libre de Turismos o de Élite: la inscripción y ponerse al día. */
const PLAZA = { T: 3500, X: 12000 };
/** Las plazas libres de Élite y Turismos las ocupan los de la categoría de abajo que son buenos, lo desean y pueden pagarlas, sin tocar a los diez que van delante, y las de Amateur, debutantes. Si sobra alguien, porque has cambiado tú de categoría, baja el último. `gone`: quien ha dejado el sitio, para contarlo. */
function fill(W, r, abs, tell, gone, libre) {
  const n = c => W.ps.filter(p => p.k === c).length - sizeOf(W, c), ult = c => { const L = ranking(W, abs, null, c).map(q => q.p); return libre && L.findLast(p => !p.y) || L.at(-1); };
  for (const c of ['X', 'T']) { for (let k = n(c); k > 0; k--) { const p = ult(c); p.k = prevCat(c).id; p.v = Math.min(p.v, 4); suit(p, r); W.wk?.down.push({ i: p.i, to: p.k }); }
    for (let k = -n(c); k > 0; k--) { const b0 = prevCat(c).id, K = ranking(W, abs, null, b0).slice(10).map(q => q.p), F = K.filter(p => p.r.filter(q => q[2] === b0).length > 2 && !(libre && p.y)), /* quien acaba de bajar no vuelve a subir al día siguiente */ p = (F.length ? F : K).sort((a, b) => AMB.aspira(b, levelOf(b), PLAZA[c]) - AMB.aspira(a, levelOf(a), PLAZA[c]))[0]; if (!p) return; const paga = p.e >= PLAZA[c]; if (paga) p.e -= PLAZA[c]; p.k = c; p.v = Math.max(1, p.v - 2); suit(p, r); if (p.z) { delete p.z.me; delete p.z.ah; HUM.apunta(p, abs, 'plaza', 'PTX'.indexOf(c)); } W.wk?.up.push({ i: p.i, to: c, by: gone?.k === c ? nameOf(gone) : '' }); if (gone?.k === c) tell?.('sube', `${nameOf(p)} sube a ${catOf(c).name}`, `Ocupa la plaza que deja ${nameOf(gone)}. ${paga ? 'Llevaba tiempo ahorrando para dar el salto.' : 'Sus patrocinadores pagan la inscripción.'}`, 'car', p.i); } }
  for (let k = n('P'); k > 0; k--) W.ps.splice(W.ps.indexOf(ult('P')), 1);
  for (let k = -n('P'); k > 0; k--) { const p = born(W, r, true); W.ps.push(p); W.wk?.debut.push({ i: p.i }); tell?.('joven', `Debuta ${nameOf(p)}, de ${p.a} años`, `Empieza en Amateur con un ${CARS[p.m].name} de serie. ${p.g > 80 ? 'Quien lo ha visto rodar habla de un talento enorme.' : `Dicen que es ${TEMPERS[p.t].name.toLowerCase()}.`}`, 'car', p.i); }
}
/** Has cambiado de categoría: tu sitio pasa a la nueva y las dos vuelven a tener los pilotos justos. */
export function sitio(W, cls, abs) { if (W.yo === cls) return; W.yo = cls; fill(W, seq(W.seed ^ abs * 7919 + 29), abs, null, null, true); /* a mitad de año se mueve a quien no tiene escudería, que no deja a nadie colgado */ }
/** Carreras de pueblo de Amateur: no salen en tus listas. Con ellas los de abajo corren ocho por semana y siguen aprendiendo y ganando lo mismo que cuando había ocho sueltas. */
const localsOf = abs => { const r = seq(abs * 48271 + 9); return (realOn() ? [105, 105, 105, 110] : [65, 75, 85, 100]).map(cv => { const track = some(VENUES, r); return { cv, lim: { cv }, track, weather: skyOf(track, abs, 'P', r()), more: 1 }; }); };
/**
 * Todo lo que se corre en una semana además del torneo que puntúa: sueltas, torneos, retos, copas, la carrera del coche de premio y las de pueblo. Se apunta quien quiere y puede: tienen tres acciones por semana, como tú, y un torneo gasta dos. Cada carrera se disputa vuelta a vuelta, y dan dinero, oficio, fama, averías y algún récord. `more`: retos, copas y premio, [{id, k, n: cuántos corren, name, c, lim, rounds, bet, foe, premio}].
 */
function sideRaces(W, abs, r, wk, more, tell) {
  const hoy = W.hoy?.w === abs ? W.hoy : null, ran = hoy ? hoy.L.map(e => e.id) : [], acts = new Map(W.ps.map(p => [p, HUM.falta(p, abs) ? -9 : p.r.some(q => q[0] === abs) ? 1 : 3])); for (const [i, n] of hoy?.a || []) { const p = W.ps.find(p => p.i === i); if (p) acts.set(p, acts.get(p) - n); }
  const E = [...more.map(e => ({ ...e })), ...toursOf(abs).map(q => ({ id: q.id, k: 'torneo', name: q.the.replace(/^(el|la) /, ''), lim: q.lim, rounds: q.rounds })), ...looseOf(abs).map(q => ({ id: q.id, k: 'suelta', name: looseName(q), lim: q.lim, rounds: [q] })), ...localsOf(abs).map(q => ({ k: 'pueblo', lim: q.lim, rounds: [q] }))].filter(e => !e.id || !ran.includes(e.id));
  E.sort((a, b) => b.rounds.length - a.rounds.length); E.forEach((e, z) => {
    const c = e.lim ? clubClass(e.lim) : e.c, N = e.rounds.length, n = e.n || GRID, cost = N > 1 ? 2 : 1, own = new Map(), mio = p => { if (!own.has(p)) own.set(p, e.lim ? clubbed(p, e.lim) : p); return own.get(p); }, bet = e.bet ? some(BOTE[c], r) : 0, foe = e.foe && W.ps.find(p => p.i === e.foe && p.k === c && acts.get(p) > 0);
    const K = W.ps.filter(p => p.k === c && p !== foe && acts.get(p) > -9 && p.e >= bet), con = K.filter(p => acts.get(p) >= cost), peso = p => AMB.ganas(p, { k: e.k, track: e.rounds[0].track, mio: mio(p) === p, bet }, TEMPERS[p.t]); let G = [...(foe ? [foe] : []), ...AMB.elige(con, n - !!foe, peso, r)]; if (G.length < n) { const L = K.filter(p => !G.includes(p)).sort((a, b) => acts.get(b) - acts.get(a)); G.push(...L.slice(0, n - G.length)); } if (G.length < n) return; // a falta de gente, repite quien menos ha corrido
    for (const p of G) acts.set(p, acts.get(p) - cost); const pr = new Map(G.map(p => [p, e.lim ? clubCar(mio(p), e.lim).pr : carOf(p).pr])), pts = new Map(G.map(p => [p, 0])), wins = new Map(); let last, O, out = 0;
    e.rounds.forEach((q, i) => { if (i) HUM.boxes(G, abs, 60 + z * 5 + i); O = simulate(W, G, q, r, pr); last = HUM.carrera(O, abs, 60 + z * 5 + i, null, .8); out += last.out; last.forEach(([p], i) => pts.set(p, pts.get(p) + (SCALE.race[i] || 0) + (GRID - i) / 100)); wins.set(last[0][0], (wins.get(last[0][0]) || 0) + 1); const f = O.fast; if (!wetOf(q.weather) && r() < .3 && mio(f) === f) record(W, abs, f, q.track, c, r, pr.get(f)); });
    const T = N > 1 ? [...G].sort((a, b) => pts.get(b) - pts.get(a)) : last.map(e => e[0]), p = T[0], gap = last[1] ? Math.max(.01, last[1][1] - last[0][1]) : 0; pagan(W, abs, { k: e.k, c, n: N, bet, premio: e.premio }, T, tell); if (e.k === 'pueblo') return;
    noteResult(W, abs, { k: e.k, c, n: e.name, t: e.rounds.at(-1).track, T, d: N > 1 ? [Math.floor(pts.get(p)) - Math.floor(pts.get(T[1])), wins.get(p) || 0, out, N] : [+(gap * 6).toFixed(1), last[0][2], out] }); if (e.k === 'suelta') wk.side.push({ cls: c, i: p.i, m: mio(p).m, lim: e.lim, name: e.name, track: e.rounds[0].track, gap: +gap.toFixed(3) });
  });
}
/** Reparte a los pilotos en categorías según lo buenos que son, con coches acordes. */
function sortOut(W, r) { W.ps.map(p => [p, levelOf(p) + r() * 10]).sort((a, b) => b[1] - a[1]).forEach(([p], i) => { p.k = i < sizeOf(W, 'X') ? 'X' : i < sizeOf(W, 'X') + sizeOf(W, 'T') ? 'T' : 'P'; const m = p.m; p.m = ride(p, r); if (m !== p.m) p.v = Math.max(1, Math.min(TOP, 1 + Math.floor(r() * 5))); }); return W; }
/** Mundo nuevo con un año ya corrido, para que la clasificación empiece llena. Acaba justo antes de la semana `abs`. */
export function newWorld(seed = Math.floor(Math.random() * 4e9), abs = YEAR, arc = false, lv = 'normal') { const W = { arc, lv, tope: 3, lim: LIM, yo: 'P', seed: seed >>> 0 || 1, next: 1, ps: [], news: [], done: -1, did: '', asc: -1, rec: {}, h: H.newBook() }, r = dice(W); while (W.ps.length < PEOPLE) W.ps.push(born(W, r, r() < .16)); sortOut(W, r); for (const p of W.ps) { p.fa = fameOf(p); HUM.nueva(p); } W.rec = firstRecords(W); for (let w = abs - YEAR; w < abs; w++) live(W, w, w < abs - 3); align(W, abs, r); metas(W, abs); return W; }
/** Los límites de CV de una partida: cambia cuando cambian las reglas. */
const LIM = '100-400';
/** Partida de cuando los límites eran 130 y 190 CV: cada uno sigue en su categoría y con sus puntos, y quien lleva un coche que ya no toca lo cambia por otro. */
function relimit(W) { const r = dice(W); for (const p of W.ps) if (!fit(p.k).includes(p.m)) p.m = ride(p, r); }
/** Guardado de otra sesión: si algo no cuadra, se empieza un mundo nuevo. A uno de antes de las licencias se le reparten las categorías. */
export function cleanWorld(W, abs, arc = false, laps, yo) { const n = Number.isFinite; if (!W || !Array.isArray(W.ps) || W.ps.length < 60 || !n(W.seed) || !n(W.next) || !W.ps.every(p => n(p.i) && typeof p.f === 'string' && typeof p.l === 'string' && NATIONS.includes(p.n) && CARS[p.m] && TEMPERS[p.t] && p.v >= 0 && p.v <= TOP && n(p.s) && n(p.e) && Array.isArray(p.r))) return sitio2(newWorld(undefined, abs, arc), yo, abs); W.arc = arc; W.yo = catOf(yo) ? yo : catOf(W.yo) ? W.yo : 'P'; if (!BAR[W.lv]) W.lv = 'normal'; cleanResults(W); delete W.wk; delete W.cuenta; for (const p of W.ps) if (!n(p.q)) p.q = Math.round(Math.max(0, p.a - 18) * (40 + p.i * 7 % 30)); /* partidas sin experiencia apuntada */ for (const p of W.ps) if (!n(p.fa) || p.fa < 0 || p.fa > 100) p.fa = catOf(p.k) ? fameOf(p) : 10; /* y sin fama: hasta la 1.16.4 */ W.news = Array.isArray(W.news) ? W.news.filter(q => typeof q?.t === 'string').slice(0, 40) : [];
  for (const p of W.ps) p.a = n(p.a) ? Math.max(18, p.a) : 25; /* hasta la 1.17.2 los había de 16 y 17 */ const moved = W.lim !== LIM && W.ps.every(p => catOf(p.k)); if (moved) { relimit(W); align(W, abs, dice(W)); } W.lim = LIM;
  if (!W.ps.every(p => catOf(p.k) && fits(p))) { sortOut(W, dice(W)); for (const p of W.ps) p.r = p.r.map(([w, q]) => [w, Math.round(q * .4), p.k]); } W.asc ??= -1; delete W.fell; if (!(Array.isArray(W.gen) && n(W.gen[0]) && catOf(W.gen[1]) && W.gen[2] > 0 && W.gen[2] < 11)) delete W.gen; W.h = H.cleanBook(W.h, TRACKS, CARS, NATIONS); const R = cleanRecords(W.rec); if (moved) { const F = firstRecords(W); for (const t of EVERY) for (const c of ['P', 'T']) if (R[t]?.[c]?.i !== 0) (R[t] ||= {})[c] = F[t][c]; } W.rec = Object.keys(R).length === EVERY.length && EVERY.every(t => CLASSES.every(c => R[t][c.id])) ? R : { ...firstRecords(W), ...R }; if (!W.tope) hardRecords(W, laps); else { if (W.tope === 1) easeElite(W); if (W.tope === 2) igualaElite(W); } grow(recast(W), abs); for (const p of W.ps) HUM.limpia(p); if (!W.ps.some(p => p.z.me)) metas(W, abs); return W; }
const sitio2 = (W, yo, abs) => { if (catOf(yo)) sitio(W, yo, abs); return W; };
/** Completa las categorías de una partida que tenía menos pilotos: llegan de otros campeonatos, con sus puntos del último año, repartidos entre los que ya había. */
function grow(W, abs) {
  if (CLASSES.every(c => W.ps.filter(p => p.k === c.id).length >= sizeOf(W, c.id))) return W; const r = seq(W.seed ^ abs * 7919 + 17), /* sin gastar el azar de la partida: lo de esta semana no cambia */ add = []; for (const c of CLASSES) for (let n = sizeOf(W, c.id) - W.ps.filter(p => p.k === c.id).length; n > 0; n--) { let p; const [a, z] = SKILL[c.id], b = a + (z - a) * .75; for (let k = 0; k < 60; k++) { p = born(W, r, c.id === 'P' && r() < .3); W.next--; if (levelOf(p) > a && levelOf(p) < b) break; } W.next++; p.k = c.id; p.m = ride(p, r); p.v = Math.min(TOP, 1 + Math.floor(r() * 5)); p.fa = fameOf(p); HUM.nueva(p); W.ps.push(p); add.push(p); }
  if (add.length) for (let w = abs - YEAR + 1; w < abs; w++) for (const c of CLASSES) { const ev = eventOf(w, c.id), L = ev ? add.filter(p => p.k === c.id && r() < .84) : []; for (let i = 0; i < L.length; i += GRID) { const G = L.slice(i, i + GRID), T = new Map(G.map(p => [p, 0])); for (const q of ev.rounds) simulate(W, G, q, r).forEach(([p], k) => T.set(p, T.get(p) + pointsFor(c.id, k + 1))); [...T].sort((x, y) => y[1] - x[1]).forEach(([p, v], k) => p.r.push([w, v + extraFor(c.id, k + 1), c.id])); } }
  return W;
}
/** Montaje con el que un piloto se acerca más al nivel `pr`, sin pasar de los CV de la categoría `cls`. */
export const matched = (p, pr, cls, cv) => ladder(p.m, cls, cv).reduce((a, b) => Math.abs(b.pr - pr) < Math.abs(a.pr - pr) ? b : a);
/** Rivales para una carrera suelta, una copa o un reto: pilotos de la categoría `cls` que van cerca del puesto `pos`, cada uno con un coche que entra en el límite `cv`. `o`: {cv, pos, foe, salt}. */
export function opponents(W, abs, cls, n = GRID - 1, o = {}) { const r = seq(abs * 97 + (o.salt || 0) * 7919 + (RULE.ruleOf(o.cv || 0).cv)), at = new Map(ranking(W, abs, null, cls).map(q => [q.p, q.pos])); return W.ps.filter(p => (p.k === cls || p.i === o.foe) && !HUM.falta(p, abs)).map(p => [p, p.i === o.foe ? -99 : Math.abs((at.get(p) || 60) - (o.pos || 40 + r() * 40)) * .8 + r() * 22 - (clubCars(o.cv).includes(p.m) ? 9 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(q => clubbed(q[0], o.cv)); }
/** Experiencia de 0 a 100: sube deprisa los primeros años y luego cada vez menos. `p.q`: carreras que ha corrido en su vida. */
export const expOf = p => Math.round(100 * (1 - Math.exp(-(p.q || 0) / 210)));
/** Nivel de un piloto en pista: lo que sabe hacer y lo que ha corrido. */
export const levelOf = p => p.s * .76 + expOf(p) * .24;
/** Lo bien que se le da la salida, de 0 a 100: reacción al apagarse el semáforo y arrancada. Es un don que nace con él y sale de su número, así que también lo tienen los de las partidas de antes; con los años mejora un poco. */
export const startOf = p => { if (p.st !== undefined) return Math.round(p.st); const r = seq(p.i * 9973 + 401); return Math.round(Math.max(5, Math.min(99, 6 + (r() + r()) * 40 + expOf(p) * .13))); };
export const startText = v => v >= 80 ? 'Sale como un tiro' : v >= 62 ? 'Suele salir bien' : v >= 42 ? 'Salidas normales' : v >= 25 ? 'Suele salir mal' : 'Se queda clavado';
// ---------- fama de los pilotos: la dan los resultados y ayuda a tener más ----------
/** Lo que vale la fama (`p.fa`, de 0 a 100). `win`: lo que dan los tres primeros puestos de un torneo en el nivel 1 (en el 2, algo más de la mitad); `top`: por acabar en la mitad de arriba; `miss`: por acabar entre los tres últimos; `up`, `down`, `rec`: subir, bajar de categoría y batir un récord; `cool`: lo que se enfría cada semana; `k`: agarre de más que saca un piloto de fama 100 frente a uno de fama `mid` (en difícil, la mitad); `cash`: euros por semana y punto, que se van en mejorar el coche. */
export const RENOWN = { win: [4.5, 2.8, 1.8], top: .35, miss: -.7, up: 7, down: -8, rec: 1.2, cls: { P: .55, T: .8, X: 1.1 }, cool: .995, k: .014, mid: 12, cash: 2.2 };
/** Suma o quita fama a un piloto. Cuanta más tiene, menos le da un buen resultado. */
export function renown(p, d) { const h = p.fa || 0; p.fa = +Math.max(0, Math.min(100, h + (d > 0 ? d * hueco(h, p.k) : d))).toFixed(1); }
/** Fama de quien aún no la tiene apuntada, por lo que ha hecho: categoría, victorias y puntos del último año. */
const fameOf = p => { const r = seq(p.i * 6007 + 91), last = p.r.reduce((n, q) => n + q[1], 0) / catOf(p.k).k; return +Math.min(88, { P: 2, T: 10, X: 20 }[p.k] + r() * 8 + Math.min(26, (p.w || 0) * .9) + Math.min(34, last / 42)).toFixed(1); };
export const fameText = v => v >= 75 ? 'Una estrella' : v >= 50 ? 'Muy famoso' : v >= 28 ? 'Conocido' : v >= 12 ? 'Empieza a sonar' : 'Casi nadie le conoce';
/** Difícil: una escalera. Los que empiezan van claramente por debajo de los buenos, y cuanto más arriba, más cerca del límite del coche. Quien promete mucho ya corre a mitad de camino de su potencial: por eso en todos los niveles hay alguien a quien cuesta ganar. */
const keen = p => levelOf(p) + .5 * Math.max(0, (p.g ?? p.s) - p.s), hardK = l => 1.005 - .11 * (Math.max(0, 95 - l) / 75) ** 1.6, eliteK = l => .975 - .015 * Math.max(0, 95 - l) / 75; // en Élite saben lo que aguanta su coche (pilotaje.js): con estas manos hasta el último va muy rápido y no se salen más de la cuenta
/** Al revés: el nivel de quien da las vueltas de unas manos `k` (las de `timed`). En difícil se mira en la escalera de sus rivales; en fácil y en normal, en la de normal, así que en fácil ganar vale menos. */
export const levelFor = (k, level) => { if (level !== 'hard') return (k - .69) / .235 * 100; const h = .98 + (k - .94) / .7; return h > 1.005 ? 95 + (h - 1.005) * 200 : 95 - 75 * ((1.005 - h) / .11) ** (1 / 1.6); };
/** Lo bien que usa el rebufo, de 0 a 100, y en qué circuitos se crece o sufre: para su ficha. */
export const towOf = p => towMark(TEMPERS[p.t], p, expOf(p) / 100), /** Lo bueno que es con lluvia, de 0 a 100, y en una palabra. */ rainOf = p => wetMark(TEMPERS[p.t], p, expOf(p) / 100), rainText = p => wetWord(rainOf(p)), tasteText = p => { const { good, bad } = tasteOf(TEMPERS[p.t], p); return `Se le dan bien ${PLACES[good]} y sufre en ${PLACES[bad]}.`.replace('dan bien la ', 'da bien la '); };
/** Con qué manos sale a la pista: parte del agarre que usa, según lo bueno que es, su día y la dificultad. */
export function handsOf(p, level, rnd = Math.random, track) { const T = TEMPERS[p.t], day = (rnd() + rnd() - 1) * T.form * .0022; return { k: Math.max(.5, Math.min(hardish(level) ? 1.005 : .955, fitOf(T, p, track, expOf(p) / 100) * (level === 'elite' ? eliteK(keen(p)) : level === 'hard' ? hardK(keen(p)) : { easy: .54, normal: .69 }[level] + levelOf(p) / 100 * { easy: .185, normal: .235 }[level]) + ((p.fa ?? RENOWN.mid) - RENOWN.mid) / 100 * RENOWN.k * (hardish(level) ? .5 : 1) + day + HUM.manos(p))), start: startOf(p) / 100, temper: moodOf(T, p, expOf(p) / 100) }; }
// ---------- retos de la semana: una eliminación, un duelo y una carrera de cuatro, los dos últimos con dinero encima de la mesa ----------
export function challengesOf(abs) { const r = seq(abs * 1597334677 + 31), T = VENUES.filter(id => !TRACKS[id].rally), take = () => T.splice(Math.floor(r() * T.length), 1)[0], one = kind => { const track = r() < .22 ? STREETS[Math.floor(r() * STREETS.length)] : take(); return { kind, track, weather: skyOf(track, abs, 'T', r()) }; }; return [{ id: 'k' + abs, ...one('elim') }, { id: 'd' + abs, ...one('duelo') }, { id: 'q' + abs, ...one('cuatro') }].map((q, i) => { const lim = rulesAt(abs).dares[i]; return { ...q, lim, cv: lim.cv }; }); }
export { AMB, H as BOOK, HUM, RULE };
