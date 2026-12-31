// La vida de los pilotos rivales fuera de la pista: su equipo, su dinero, el desgaste y las averías de su coche, cómo deciden arreglarlas, su ánimo, sus lesiones, sus piques y lo que les pasa en casa. Se guarda con cada piloto (p.z). Sin dependencias gráficas.
import { CARS, TRACKS } from '../engine/index.ts'; import * as AMB from './ambicion.js'; import { carPrice } from './catalogo.js'; import { dateOf } from './calendario.js'; import { NATIONS, firstNames, lastNames } from './drivers.js'; import { LEVELS, PAY, PERK, ROLES } from './plantilla.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100, r10 = v => Math.round(v / 10) * 10, eur = v => `${Math.round(v).toLocaleString('es-ES')} €`;
/** Azar propio de cada piloto y cada momento: no gasta el del mundo. */
const dado = (...n) => { let s = 0x9E3779B9; for (const v of n) { s = Math.imul(s ^ (v | 0), 0x85EBCA77); s ^= s >>> 13; } s >>>= 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }; };
/** El número propio de un piloto: sale de su nombre, para que en cada partida les pasen cosas distintas. */
const suyo = p => { let h = p.i; for (const c of p.f + p.l) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
const nombre = p => `${p.f} ${p.l}`;

// ---------- tablas ----------
/** Averías. price: € en un utilitario de Amateur, antes de contar la mano de obra; weeks: semanas que tarda la pieza; power: fuerza que le queda al motor; hands: agarre que pierde; stop: con ella no puede correr; name: qué tiene; tone: cómo se dice en una lista. */
export const AVERIAS = {
  motor: { name: 'Motor roto', corto: 'el motor', price: 560, weeks: 2, power: .66, hands: 0, stop: true, odds: .16 }, aceite: { name: 'Fuga de aceite', corto: 'una fuga de aceite', price: 170, weeks: 1, power: .78, hands: 0, odds: .22 },
  embrague: { name: 'Embrague quemado', corto: 'el embrague', price: 200, weeks: 1, power: .80, hands: .004, odds: .18 }, frenos: { name: 'Frenos en las últimas', corto: 'los frenos', price: 140, weeks: 1, power: 1, hands: .030, odds: .16 },
  suspension: { name: 'Suspensión doblada', corto: 'la suspensión', price: 240, weeks: 1, power: 1, hands: .034, odds: .16 }, chapa: { name: 'Carrocería rota', corto: 'la carrocería', price: 110, weeks: 1, power: .92, hands: .010, odds: .12 },
};
/** En lo guardado, las averías, las bajas, los sucesos y las líneas del diario van por su número: lo nuevo se añade siempre al final de cada tabla. */
const TIPO = Object.keys(AVERIAS), CLASE = { P: 1, T: 2, X: 4 }, REMIENDO = .45;
/** Puestos que llenan los rivales, por orden de prisa, cuántos caben y de qué nivel en cada categoría. */
export const PUESTOS = ['mecanico', 'pista', 'jefe']; const HUECOS = { P: 1, T: 2, X: 3 }, NIVEL = { P: [1, 2], T: [2, 4], X: [3, 5] };
/** Nivel medio del ingeniero en cada categoría: por encima ayuda y por debajo quita, así el conjunto no va ni más ni menos deprisa. */
const MEDIO = { P: 0, T: 2.8, X: 4.1 };
/** Cómo administra el dinero cada carácter: guarda, lo que quiere tener de sobra antes de gastar (en meses de sueldos y en parte de la reparación); revisa, el desgaste con el que lleva el coche al taller; remienda, si prefiere salir como sea. */
const MODO = { agresivo: [0, 1, 1], fino: [.4, .65, 0], constante: [.6, .55, 0], temerario: [0, 1.25, 1], defensivo: [.6, .75, 0], nervioso: [.9, .7, 0], calculador: [1.2, .6, 0] };
/** Lo que ponen cada semana sus patrocinadores para el equipo y el taller. */
const AYUDA = { P: 45, T: 200, X: 620 }, HUCHA = { P: 14000, T: 34000, X: 90000 };
/** Lo que les pasa en casa: [qué ha pasado, ánimo, dinero, semanas sin correr, cada cuánto]. */
export const VIDA = {
  boda: ['Se casa. Media parrilla estuvo en la fiesta', 14, -400, 0, 1], bebe: ['Ha tenido un bebé y duerme poco, pero está feliz', 12, -150, 0, 1], ruptura: ['Ha roto con su pareja y no lo lleva bien', -16, 0, 0, 1.2], mudanza: ['Se ha mudado para vivir cerca del taller', 5, -250, 0, 1], horas: ['Hace horas extra en su trabajo para pagarse las carreras', -4, 450, 0, 1.6],
  robo: ['Le han robado las herramientas del taller', -10, -350, 0, .8], vecinos: ['Los vecinos han hecho una colecta para ayudarle', 10, 400, 0, 1], familia: ['Falta una semana para cuidar de alguien de su familia', -8, 0, 1, .8], perro: ['Ha adoptado un perro y se lo lleva a los circuitos', 8, 0, 0, .8], dudas: ['Ha pensado en dejarlo, pero su gente le ha convencido de seguir', -9, 0, 0, .8], entreno: ['Se ha pasado la semana en el simulador hasta las tantas', 5, 0, 0, 1.4],
};
/** Por qué no puede correr alguien: [cómo se dice, semanas como poco, y de más]. */
export const BAJAS = { gripe: ['tiene gripe', 1, 0], espalda: ['tiene la espalda mal', 1, 2], muneca: ['se ha roto la muñeca en un accidente', 3, 3], costilla: ['tiene una costilla rota de un accidente', 2, 3], familia: ['está con su familia', 1, 0] };
const BAJA = Object.keys(BAJAS), CASA = Object.keys(VIDA);

// ---------- gomas de lluvia y cadenas ----------
/** Cuántos las tienen de entrada en cada categoría, lo que cuestan y las ganas de comprarlas cada semana: el prudente y el calculador, antes que nadie. */
const DE_AGUA = { P: [.4, .15], T: [.8, .5], X: [1, .9] }, PIDEN = [250, 170], PREVE = { agresivo: .6, fino: 1.4, constante: 1.1, temerario: .4, defensivo: 1.2, nervioso: 1.3, calculador: 1.7 };
const estrena = p => { const r = dado(suyo(p), 83), [a, b] = DE_AGUA[p.k] || DE_AGUA.P; return (r() < a ? 1 : 0) + (r() < b ? 2 : 0); };
const gomasDe = p => p.z?.go ?? estrena(p);
/** Los juegos que lleva a una carrera, además de los que tiene puestos: tipos de goma. */
export const juegos = (p, puestas) => [puestas, ...gomasDe(p) & 1 ? ['Tire_Rain'] : [], ...gomasDe(p) & 2 ? ['Tire_Snow_Chains'] : []];
/** En las carreras que no ves, lo que gana o pierde por llevar o no las gomas que pide el tiempo. Los de tierra llevan todos las mismas. */
export const calzado = (p, q) => q.weather === 'nieve' ? gomasDe(p) & 2 ? 1.004 : .997 : TRACKS[q.track]?.rally ? 1 : gomasDe(p) & 1 ? 1.004 : .982;
const compraGomas = (p, abs) => { const z = p.z, r = dado(suyo(p), abs, 89); if (z.av || z.go === 3 || r() > .035 * (PREVE[p.t] || 1)) return; const i = z.go & 1 ? 1 : 0, c = PIDEN[i]; if (p.e < c * 3 + nomina(p)) return; p.e -= c; z.go |= 1 << i; apunta(p, abs, 'gomas', i); };

// ---------- lo que se guarda ----------
/** Cuentan mucho las letras: son más de trescientos pilotos en cada partida. eq: su equipo, por el orden de PUESTOS, cada uno [nivel, meses de contrato, ánimo, número del que sale su nombre, o su nombre y su país si buscó trabajo contigo] o 0; w: desgaste del coche, de 0 a más de 1; an: ánimo, de 0 a 100; di: su diario, [[semana, línea de DIARIO, dato]]. Y solo si hay algo: av, la avería, {k, s: lo que le afecta, de 0 a 1, st: roto, taller o remiendo, t: semana en la que está listo, o hasta la que aguanta sin arreglarlo}; ba, la baja, {k, t: semana en la que vuelve}; ri, con quién está picado; me, su meta de la temporada, [número, puesto]; ah, el coche para el que ahorra (ambicion.js). go: gomas especiales que tiene en el taller, 1 de lluvia y 2 cadenas, sumadas. */
export const nueva = p => { const r = dado(suyo(p), 71), z = { eq: PUESTOS.map((_, i) => i < (HUECOS[p.k] || 1) && r() < (p.k === 'P' ? .45 : .8) ? persona(r, sube(p, r)) : 0), w: r2(r() * .6), an: Math.round(40 + r() * 20), di: [], go: estrena(p) }; p.z = z; return z; };
const Z = p => p.z || nueva(p), sube = (p, r) => { const [a, b] = NIVEL[p.k] || NIVEL.P; return Math.min(b, a + Math.floor(r() * (b - a + 1) * clamp(.55 + (p.fa || 0) / 60, 0, 1))); };
const LV = 0, MES = 1, GUSTO = 2, QUIEN = 3, persona = (r, lv) => [lv, 3 + Math.floor(r() * 10), 65, Math.floor(r() * 1e5)];
/** Nombre y país de alguien del equipo. */
const gente = m => { if (m[4]) return { f: m[4], l: m[5], n: m[6] }; return desde(m[QUIEN]); }, desde = s => { const r = dado(s, 3), n = NATIONS[Math.floor(r() * NATIONS.length)], F = firstNames(n), L = lastNames(n); return { n, f: F[Math.floor(r() * F.length)], l: L[Math.floor(r() * L.length)] }; };
/** Quién tiene en cada puesto: [{k, lv, f, l, n}]. */
export const equipo = p => PUESTOS.flatMap((k, i) => p.z?.eq[i] ? [{ k, lv: p.z.eq[i][LV], ...gente(p.z.eq[i]) }] : []);
/** Los pasos de una misma avería ocupan una sola línea: se queda el último. */
const PASOS = ['rompe', 'arregla', 'taller', 'listo', 'remiendo', 'ahorra', 'marca', 'prestado'];
export const apunta = (p, abs, k, x = 0) => { const D = Z(p).di, n = LINEAS.indexOf(k), j = PASOS.includes(k) && k !== 'rompe' ? D.findIndex(d => PASOS.includes(LINEAS[d[1]]) && d[2] === x) : k === 'revisa' && D[0]?.[1] === n ? 0 : -1; if (j >= 0) D.splice(j, 1); D.unshift([abs, n, x]); D.length = Math.min(D.length, 4); };
const nivel = (p, k) => { const m = p.z?.eq[PUESTOS.indexOf(k)]; return m ? Math.max(1, m[LV] - (m[GUSTO] < 25 ? 1 : 0)) : 0; };
export const anima = (p, d) => { const z = Z(p); z.an = Math.round(clamp(z.an + d, 0, 100) * 10) / 10; };
/** Lo que se le va cada mes en sueldos. */
export const nomina = p => r10((p.z?.eq || []).reduce((n, m, i) => n + (m ? PAY[m[LV]] * ROLES[PUESTOS[i]].pay : 0), 0));
/** Lo que le cuesta una reparación: más en un coche caro y menos con un buen mecánico. */
export const coste = (p, k) => r10(AVERIAS[k].price * 1.7 * CLASE[p.k] * clamp(Math.sqrt(carPrice(p.m) / 7000), .8, 1.8) * (1 - PERK.taller[nivel(p, 'mecanico')]));
/** Lee lo guardado. Los pilotos de las partidas de antes estrenan vida. */
export function limpia(p) {
  const q = p.z, n = Number.isFinite, t = (v, l) => typeof v === 'string' && v.length < 40 && !/[<>&"]/.test(v); if (!q || typeof q !== 'object' || !n(q.w) || !n(q.an)) return void nueva(p);
  const z = p.z = { eq: PUESTOS.map((_, i) => { const m = q.eq?.[i]; if (!Array.isArray(m) || ![1, 2, 3, 4, 5].includes(m[0]) || !m.slice(0, 4).every(n)) return 0; const o = [m[0], clamp(Math.round(m[1]), 0, 24), clamp(m[2], 0, 100), m[3]]; if (t(m[4]) && t(m[5]) && NATIONS.includes(m[6])) o.push(m[4], m[5], m[6]); return o; }), w: clamp(q.w, 0, 2), an: clamp(q.an, 0, 100), di: (Array.isArray(q.di) ? q.di : []).filter(d => Array.isArray(d) && n(d[0]) && LINEAS[d[1]] && (n(d[2]) || t(d[2]))).slice(0, 4).map(d => d.slice(0, 3)), go: Number.isInteger(q.go) ? q.go & 3 : estrena(p) };
  for (const k in q) { const a = q[k]; if (k === 'av' && a && AVERIAS[a.k] && n(a.s) && ['roto', 'taller', 'remiendo'].includes(a.st)) z.av = { k: a.k, s: clamp(a.s), st: a.st, t: n(a.t) ? a.t : 0 }; if (k === 'ba' && a && BAJAS[a.k] && n(a.t)) z.ba = { k: a.k, t: a.t }; if (k === 'ri' && Number.isInteger(a)) z.ri = a; AMB.limpia(z, k, a, CARS); }
}

// ---------- lo que se nota en la pista ----------
/** No corre esa semana: está de baja o tiene el motor roto. */
export const falta = (p, abs) => { const z = p.z; return !!z && (!!z.ba && z.ba.t > abs || !!z.av && !!AVERIAS[z.av.k].stop && z.av.st !== 'remiendo' && z.av.t > abs); };
/** Fuerza que conserva su motor, de 0 a 1. */
export const fuerza = p => { const a = p.z?.av; return a ? 1 - (1 - AVERIAS[a.k].power) * a.s : 1; };
/** Lo que se alarga su vuelta por ir sin toda la fuerza. */
export const lastre = p => 1 + (1 - fuerza(p)) * .24;
/** Agarre de más o de menos por su ánimo, por su ingeniero de pista y por lo que lleve roto. */
export const manos = p => { const z = p.z; if (!z) return 0; const e = nivel(p, 'pista'); return (z.an - 50) / 50 * .006 + (p.k === 'P' ? 0 : (e - MEDIO[p.k]) * .0011) - (z.av ? AVERIAS[z.av.k].hands * z.av.s : 0); };
/** Cuántas papeletas lleva para romper en una carrera, con 1 como lo normal. */
export const riesgo = p => { const z = p.z; return z ? clamp(.45 + 1.5 * z.w * z.w + (z.av ? .9 : 0), .4, 4) * (1 - .08 * nivel(p, 'mecanico')) : 1; };

// ---------- después de cada carrera ----------
const rompe = (p, abs, k, s = 1) => { const z = Z(p); if (z.av && AVERIAS[z.av.k].price > AVERIAS[k].price) return false; z.av = { k, s, st: 'roto', t: abs + 6 }; apunta(p, abs, 'rompe', TIPO.indexOf(k)); return true; };
const lesion = (p, abs, k, r) => { const [, a, b] = BAJAS[k]; Z(p).ba = { k, t: abs + 1 + a + Math.floor(r() * (b + 1)) }; apunta(p, abs, 'baja', BAJA.indexOf(k)); anima(p, -8); };
/** Lo que siente al bajarse del coche: cuenta lo que esperaba y si ha ganado a quien le tiene picado. `esp` y `ha`: puesto que esperaba y el que ha hecho, desde 0. */
const siente = (p, esp, ha, n) => anima(p, clamp((esp - ha) / Math.max(4, n) * 9, -6, 6) + (ha === 0 ? 4 : 0));
/** Una carrera que no ves. `L`: [[piloto, tiempo]] por orden de llegada; `serie`: por orden de lo que se esperaba. `uso`: lo dura que es, con 1 para las de un torneo que puntúa. Gasta los coches y quien rompe se va al final de la lista; en `.out`, cuántos han roto. */
export function carrera(L, abs, salt, serie = null, uso = 1) {
  const fin = [], fuera = []; for (const e of L) { const p = e[0], z = Z(p), r = dado(suyo(p), abs, salt); if (z.av?.st === 'roto' && z.av.t <= abs) { delete z.av; z.w = .2; } /* nadie está parado para siempre: alguien le deja un motor */ z.w = r2(Math.min(2, z.w + (.03 + r() * .02) * uso)); if (r() < .055 * uso * riesgo(p)) { let q = r(), k = 0; while (k < TIPO.length - 1 && (q -= AVERIAS[TIPO[k]].odds) > 0) k++; rompe(p, abs, TIPO[k]); anima(p, -7); if (TIPO[k] === 'suspension' && r() < .25) lesion(p, abs, r() < .5 ? 'muneca' : 'costilla', r); if (r() < .7) { fuera.push(e); continue; } } fin.push(e); }
  const O = [...fin, ...fuera]; if (serie) O.forEach(([p], i) => siente(p, serie.indexOf(p), i, O.length)); O.out = fuera.length; return O;
}
/** Una carrera que has corrido tú. `L`: [{p, place: desde 0, km, rota: avería de la pista, golpe: {engine, suspension, body}, abandona}] de cada rival. */
const DE_PISTA = { aceite: 'aceite', motor: 'motor', reventon: 'suspension', pieza: 'chapa' };
export function contigo(L, abs, n, salt = 0) {
  const serie = [...L].sort((a, b) => (a.p.o || 999) - (b.p.o || 999)); for (const e of L) { const p = e.p, z = Z(p), r = dado(suyo(p), abs, 977 + salt), g = e.golpe || {}; z.w = r2(Math.min(2, z.w + .03 + r() * .02)); const k = DE_PISTA[e.rota] || (g.suspension > .45 ? 'suspension' : g.engine > .5 ? 'aceite' : g.body > .6 ? 'chapa' : ''); if (k) { rompe(p, abs, k); anima(p, -5); } if (Math.max(g.suspension || 0, g.body || 0) > .85 && r() < .2) lesion(p, abs, r() < .5 ? 'muneca' : 'costilla', r); siente(p, serie.indexOf(e), Math.min(e.place, L.length - 1), n); }
}
/** Entre dos carreras del mismo torneo: su mecánico arregla lo que puede y con lo que lleva. Devuelve lo que se ve en su box: [{p, text, bien}]. */
export function boxes(L, abs, salt = 0) {
  const out = []; for (const p of L) { const z = Z(p), a = z.av; if (!a || a.st !== 'roto') continue; const r = dado(suyo(p), abs, 313 + salt), F = AVERIAS[a.k], lv = nivel(p, 'mecanico'), c = coste(p, a.k), m = z.eq[0], quien = m ? gente(m).f : 'Un amigo suyo', X = F.corto;
    if (!F.stop && p.e >= c && r() < .25 + .15 * lv) { p.e -= c; delete z.av; apunta(p, abs, 'arregla', TIPO.indexOf(a.k)); out.push({ p, bien: 2, text: `${quien} ha arreglado ${X} a tiempo.` }); }
    else { const s = F.stop ? .62 - .06 * lv : REMIENDO; z.av = { k: a.k, s: r2(s), st: 'remiendo', t: abs }; p.e = Math.max(0, p.e - r10(c * .25)); out.push({ p, bien: F.stop ? 0 : 1, text: F.stop ? 'Monta un motor viejo prestado. Va a correr menos.' : `Sale con un remiendo: no ha dado tiempo a arreglar ${X}.` }); } }
  return out.sort((a, b) => a.bien - b.bien);
}
const PIQUES = [[(a, b) => `${a} y ${b} acaban a gritos`, 'Se tocaron en la última curva y siguieron discutiendo en los boxes. Habrá revancha.'], [(a, b) => `${a} no saluda a ${b}`, 'Dice que le cerró la puerta tres veces en la misma vuelta.'], [(a, b) => `${a} y ${b}, una carrera aparte`, 'Llevan todo el torneo peleando por el mismo puesto y ya no se dirigen la palabra.'], [(a, b) => `${a} señala a ${b}`, '«Hay gente que solo sabe adelantar empujando», ha dicho al bajarse del coche.']];
/** Se acaba un torneo: los que llegan siempre juntos acaban picados, y ganar al del pique alegra. `T`: pilotos por orden (0, tú). */
export function general(T, abs, tell) {
  T.forEach((p, i) => { const z = p && p.z; if (!z) return; const j = z.ri && T.findIndex(q => q && q.i === z.ri); if (j > 0 || z.ri && T[0]?.i === z.ri) anima(p, i < j ? 4 : -4); const q = T[i + 1], r = dado(suyo(p), abs, 41); if (q?.z && !z.ri && !q.z.ri && r() < .025 * (['agresivo', 'temerario'].includes(p.t) || ['agresivo', 'temerario'].includes(q.t) ? 2.2 : 1)) { z.ri = q.i; q.z.ri = p.i; apunta(p, abs, 'pique', q.i); apunta(q, abs, 'pique', p.i); const [t, x] = PIQUES[Math.floor(r() * PIQUES.length)]; tell?.(p, 'vida', t(nombre(p), nombre(q)), x, 2); } });
}

// ---------- una semana de vida ----------
/** `cuenta(p, clase, titular, texto, peso)`: por si da para noticia. */
export function semana(W, abs, cuenta) {
  const hoy = dateOf(abs), paga = hoy.i === 0, ids = new Set(W.ps.map(p => p.i)), amigos = {}; for (const p of W.ps) (amigos[p.n + p.k] ||= []).push(p);
  for (const p of W.ps) {
    const z = Z(p), r = dado(suyo(p), abs, 7), next = abs + 1; if (z.ri && !ids.has(z.ri)) delete z.ri; else if (z.ri && r() < .02) { apunta(p, abs, 'paz', z.ri); const q = W.ps.find(q => q.i === z.ri); if (q?.z?.ri === p.i) { delete q.z.ri; apunta(q, abs, 'paz', p.i); } delete z.ri; }
    anima(p, (50 - z.an) * .1); if (z.ba && z.ba.t <= next) { delete z.ba; apunta(p, abs, 'vuelve'); cuenta(p, 'vida', `${nombre(p)} vuelve a correr`, 'Ya tiene el alta y se ha subido al coche esta misma semana.', .6); }
    p.e += AYUDA[p.k]; compraGomas(p, abs); if (paga) cobran(p, abs, cuenta); contrata(p, abs, r, cuenta);
    if (r() < .004 + (p.a > 34 ? .003 : 0) && !z.ba) { lesion(p, abs, r() < .6 ? 'gripe' : 'espalda', r); cuenta(p, 'vida', `${nombre(p)} es baja`, `No podrá correr porque ${BAJAS[z.ba.k][0]}. ${vuelta(z.ba.t - next)}`, 1.5); }
    else if (r() < .016) { const K = Object.keys(VIDA), S = K.reduce((n, k) => n + VIDA[k][4], 0); let q = r() * S, i = 0; while (i < K.length - 1 && (q -= VIDA[K[i]][4]) > 0) i++; const [x, d, eu, w] = VIDA[K[i]]; anima(p, d); p.e = Math.max(0, p.e + eu * CLASE[p.k]); if (w && !z.ba) z.ba = { k: 'familia', t: next + w }; apunta(p, abs, 'vida', i); cuenta(p, 'vida', `La vida de ${nombre(p)}`, x + '.', .7); }
    if (z.av) repara(p, abs, r, amigos[p.n + p.k], cuenta); else { const [g, tope] = MODO[p.t] || MODO.constante, c = r10(70 * CLASE[p.k] * (1 - PERK.taller[nivel(p, 'mecanico')])); if (z.w > tope && p.e > c * (1 + g)) { p.e -= c; z.w = .05; apunta(p, abs, 'revisa'); } }
  }
}
const vuelta = n => n <= 1 ? 'Volverá en una semana.' : `Volverá en unas ${n} semanas.`;
const dato = m => m[4] ? `${m[4]} ${m[5]}` : m[QUIEN];
/** Fin de mes: caprichos, sueldos, contratos que se acaban y gente que se va si no cobra. */
function cobran(p, abs, cuenta) {
  const z = p.z, mano = dado(suyo(p), 19)(), suelo = 260 * CLASE[p.k] ** 1.6; if (!z.ah && p.e > HUCHA[p.k]) p.e -= r10((p.e - HUCHA[p.k]) * .15); /* a quien le sobra y no ahorra para un coche lo mete en el equipo: si no, el dinero se amontona con los años */ if (mano > .5 && p.e > suelo) p.e -= r10((p.e - suelo) * (mano - .5) * 1.6); /* hay quien ahorra y a quien se le va el dinero de las manos */ PUESTOS.forEach((k, i) => {
    const m = z.eq[i]; if (!m) return; const s = r10(PAY[m[LV]] * ROLES[k].pay), { f, l } = gente(m), va = why => { z.eq[i] = 0; apunta(p, abs, why, dato(m)); anima(p, -5); cuenta(p, 'equipo', `${nombre(p)} se queda sin ${ROLES[k].name.toLowerCase()}`, why === 'impago' ? `${f} ${l} llevaba tiempo sin cobrar y ha recogido sus cosas.` : `${f} ${l} ha terminado su contrato y no ha querido renovar.`, 1); };
    if (i >= HUECOS[p.k]) return va('contrato'); /* al bajar de categoría no puede con tanta gente */
    if (p.e >= s) { p.e -= s; m[GUSTO] = Math.round(clamp(m[GUSTO] + (z.an - 50) * .06 + 1, 0, 100)); } else { m[GUSTO] = clamp(m[GUSTO] - 35, 0, 100); if (m[GUSTO] < 20) return va('impago'); }
    if (--m[MES] <= 0) { if (m[GUSTO] >= 45 && p.e > s * 3) { m[MES] = 6; if (m[LV] < NIVEL[p.k][1] && dado(suyo(p), abs, k.length)() < .3) { m[LV]++; apunta(p, abs, 'renueva', dato(m)); } } else va('contrato'); }
  });
}
function contrata(p, abs, r, cuenta) { const i = p.z.eq.findIndex((m, i) => !m && i < HUECOS[p.k]); if (i < 0 || r() > .12) return; for (let lv = sube(p, r); lv > 0; lv--) if (p.e > PAY[lv] * ROLES[PUESTOS[i]].pay * 4 + nomina(p) * 2) return void ficha(p, abs, i, persona(r, lv), cuenta); }
function ficha(p, abs, i, m, cuenta, extra = '') { const { f, l } = gente(m); p.z.eq[i] = m; apunta(p, abs, 'ficha', dato(m)); anima(p, 4); cuenta(p, 'equipo', `${nombre(p)} ficha a ${f} ${l}`, `${ROLES[PUESTOS[i]].name}, nivel ${LEVELS[m[LV]].toLowerCase()}. ${extra || 'Quiere un equipo de verdad a su alrededor.'}`, extra ? 4 : 1); }
/** Quien se quedó sin firmar contigo este mes busca otro equipo. `L`: los que estaban libres, con `no` si llegaste a hablar con él. */
export function mercado(W, abs, L, cuenta) {
  const r = dado(abs, 555), out = []; for (const q of L.filter(q => PUESTOS.includes(q.role)).sort((a, b) => !!b.no - !!a.no)) { if (out.length > 2) break; const c = q.lv > 3 ? 'X' : q.lv > 1 ? 'T' : 'P', K = W.ps.filter(p => p.k === c && p.z && PUESTOS.indexOf(q.role) < HUECOS[c] && (p.z.eq[PUESTOS.indexOf(q.role)]?.[LV] || 0) < q.lv && p.e > q.pay * 5 + nomina(p) * 2 && !out.some(e => e.p === p)); if (!K.length) continue; const p = K[Math.floor(r() * K.length)]; ficha(p, abs, PUESTOS.indexOf(q.role), [q.lv, 6, 70, 0, q.f, q.l, q.n], q.no || !out.length ? cuenta : () => { }, q.no ? 'Estuvo hablando contigo y no os pusisteis de acuerdo.' : 'También buscaba sitio en tu equipo este mes.'); out.push({ p, q }); } return out;
}
/** Qué hace con el coche roto: depende de su carácter, de su dinero y de quién le eche una mano. */
function repara(p, abs, r, gente, cuenta) {
  const z = p.z, a = z.av, F = AVERIAS[a.k], next = abs + 1; if (a.st === 'taller') { if (a.t <= next) { delete z.av; z.w = Math.min(z.w, .2); anima(p, 4); apunta(p, abs, 'listo', TIPO.indexOf(a.k)); } return; }
  if (a.st === 'roto' && a.t <= next || a.st === 'remiendo' && a.t + 16 <= next) { delete z.av; z.w = .3; anima(p, 5); apunta(p, abs, 'prestado', TIPO.indexOf(a.k)); return; }
  const c = r10(coste(p, a.k) * (a.st === 'remiendo' ? .8 : 1)), [guarda, , prisa] = MODO[p.t] || MODO.constante, lv = nivel(p, 'mecanico'), al = (st, s) => { const t = next + Math.max(1, F.weeks + Math.floor(r() * 2.6) - (lv > 3 ? 1 : 0)); z.av = { k: a.k, s, st, t }; }, vende = txt => cuenta(p, 'averia', txt[0], txt[1], F.stop ? 2.6 : .8);
  const remienda = () => { p.e = Math.max(0, p.e - r10(c * .3)); al('remiendo', F.stop ? .6 : REMIENDO); apunta(p, abs, 'remiendo', TIPO.indexOf(a.k)); vende([`${nombre(p)} no espera al taller`, `${F.name}. Lo ha remendado con ${eur(r10(c * .3))} y piensa correr así.`]); }; if (prisa && p.e >= c * .3 && r() < .6) return a.st === 'roto' ? remienda() : undefined; // quien tiene prisa por correr va dejándolo de una semana para otra
  if (p.e >= c + guarda * (nomina(p) + c)) { p.e -= c; al('taller', F.stop ? 1 : REMIENDO); apunta(p, abs, 'taller', TIPO.indexOf(a.k)); return vende([F.stop ? `${nombre(p)} rompe el motor` : `${nombre(p)}, con el coche en el taller`, `${F.stop ? 'Hay que rehacerlo' : F.name}. Le cuesta ${eur(c)}${F.stop ? ' y no correrá hasta que esté listo' : ' y corre con un apaño mientras llega la pieza'}.`]); }
  if (prisa && a.st === 'roto' && p.e >= c * .3) return remienda();
  const am = gente?.find(q => q !== p && q.i !== z.ri && q.e > c * 6); if (am && r() < .3) { am.e -= c; al('taller', F.stop ? 1 : REMIENDO); apunta(p, abs, 'amigo', am.i); anima(p, 6); return vende([`${nombre(am)} paga la avería de ${nombre(p)}`, `Son rivales en la pista y amigos fuera. ${F.name}: ${eur(c)}.`]); }
  if ((p.fa || 0) > 18 && r() < .35) { al('taller', F.stop ? 1 : REMIENDO); apunta(p, abs, 'marca', TIPO.indexOf(a.k)); return vende([`Un patrocinador saca del apuro a ${nombre(p)}`, `${F.name}. No le llegaba para arreglarlo y lo paga la marca.`]); }
  if (p.e >= c) { p.e -= c; al('taller', F.stop ? 1 : REMIENDO); apunta(p, abs, 'taller', TIPO.indexOf(a.k)); return; }
  p.e += 90 * CLASE[p.k]; anima(p, -3); if (!z.di.length || LINEAS[z.di[0][1]] !== 'ahorra') { apunta(p, abs, 'ahorra', TIPO.indexOf(a.k)); vende([`${nombre(p)} no puede pagar la reparación`, `${F.name}: son ${eur(c)}. Trabaja horas extra para juntarlos${F.stop ? ' y de momento no corre' : ''}.`]); }
}

// ---------- cómo se cuenta ----------
const modelo = id => CARS[id]?.name || 'coche', averia = i => AVERIAS[TIPO[i]]?.name.toLowerCase() || 'avería', alguien = x => typeof x === 'string' ? x : (q => `${q.f} ${q.l}`)(desde(x)), quien = (W, i) => { const p = W?.ps.find(p => p.i === i); return p ? nombre(p) : 'un piloto que ya no corre'; };
/** Lo que dice cada línea de su diario. */
const DIARIO = {
  rompe: x => `Avería en carrera: ${averia(x)}`, arregla: x => `Su equipo lo arregla entre carreras: ${averia(x)}`, taller: x => `Al taller: ${averia(x)}`, listo: x => `Coche arreglado: ${averia(x)}`, remiendo: x => `Corre con un remiendo: ${averia(x)}`, ahorra: x => `No le llega para la reparación: ${averia(x)}`, marca: x => `Un patrocinador le paga la reparación: ${averia(x)}`, amigo: (x, W) => `${quien(W, x)} le presta dinero para el coche`, prestado: x => `Unos amigos le consiguen las piezas: ${averia(x)}`, revisa: () => 'Revisión completa del coche',
  baja: x => `Baja: ${BAJAS[BAJA[x]]?.[0] || 'no puede correr'}`, vuelve: () => 'Vuelve a correr', vida: x => VIDA[CASA[x]]?.[0] || 'Una semana rara', pique: (x, W) => `Bronca con ${quien(W, x)}`, paz: (x, W) => `Hace las paces con ${quien(W, x)}`, ficha: x => `Ficha a ${alguien(x)}`, renueva: x => `${alguien(x)} renueva y sube de nivel`, impago: x => `${alguien(x)} se va sin cobrar`, contrato: x => `${alguien(x)} no renueva y se va`,
  cumple: x => `Cumple lo que se propuso: ${AMB.metaCorta(x)}`, falla: x => `Se queda sin su meta: ${AMB.metaCorta(x)}`, compra: x => `Se compra un ${modelo(x)}`, vende: x => `Vende su coche y sigue con un ${modelo(x)}`, plaza: x => `Compra una plaza en ${['Amateur', 'Turismos', 'Élite'][x] || 'otra categoría'}`, premio: x => `Gana un ${modelo(x)} en una carrera y se lo queda`, retira: x => `Su patrocinador le retira el coche y sigue con un ${modelo(x)}`, vendido: x => `Gana un ${modelo(x)} en una carrera y lo vende`, gomas: x => x ? 'Compra unas cadenas para la nieve' : 'Compra un juego de neumáticos de lluvia',
}, LINEAS = Object.keys(DIARIO);
export const diario = (W, p) => (p.z?.di || []).map(([w, k, x]) => [w, DIARIO[LINEAS[k]](x, W)]);
export const animoText = v => v >= 72 ? 'Eufórico' : v >= 58 ? 'Con confianza' : v >= 42 ? 'Tranquilo' : v >= 28 ? 'Bajo de ánimo' : 'Hundido';
/** Cómo está su coche: [en una frase, que puede llevar detrás lo que ha hecho con la avería, 0 mal, 1 regular, 2 bien]. */
export function cocheText(p, abs) { const z = p.z, a = z?.av; if (a) { const F = AVERIAS[a.k], n = a.t - abs; return [`${F.name}. ${a.st === 'taller' ? `En el taller, listo ${n <= 1 ? 'la semana que viene' : `dentro de ${n} semanas`}${F.stop ? '' : '. Mientras, corre con un apaño'}` : a.st === 'remiendo' ? 'Corre con un remiendo' : 'Sin arreglar todavía'}`, F.stop && a.st !== 'remiendo' ? 0 : 1]; } const w = z?.w || 0; return [w > .9 ? 'Muy gastado, puede romperse' : w > .55 ? 'Le toca revisión' : 'En buen estado', w > .9 ? 1 : 2]; }
/** En dos palabras, para las listas de inscritos. '' si no hay nada que contar. */
export const aviso = (p, abs) => { const z = p.z; return !z ? '' : z.ba && z.ba.t > abs ? 'de baja' : z.av ? z.av.st === 'roto' ? AVERIAS[z.av.k].name.toLowerCase() : 'coche tocado' : z.an >= 78 ? 'en racha' : z.an <= 22 ? 'hundido' : ''; };
/** Lo que un analista te cuenta de él. */
export const pista = p => { const z = p.z; return !z ? '' : z.av ? ` Llega con el coche tocado: ${averia(TIPO.indexOf(z.av.k))}.` : z.w > .9 ? ' Lleva el coche muy gastado y puede romper.' : z.an >= 72 ? ' Viene con mucha confianza.' : z.an <= 28 ? ' Está bajo de ánimo: apriétale.' : ''; };
