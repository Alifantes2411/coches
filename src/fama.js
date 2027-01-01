// Tu fama en el modo carrera, de 0 a 100: se gana muy poco a poco corriendo, cuesta más cuanta más tienes y se enfría si no corres. Y las entrevistas, que la suben o la bajan según lo que contestes. Sin dependencias gráficas.
import * as M from './mundo.js'; import { ASK } from './entrevistas.js'; import * as FOE from './enemigo.js'; import { perk } from './plantilla.js'; import * as RIV from './rivalidades.js';
export { ASK };
/** Lo que da cada cosa antes de aplicar lo que cuesta subir. `race` y `event`: por ganar, por podio, por acabar en la mitad de arriba y por acabar entre los tres últimos; `cls`: cuánto se ve cada categoría; `idle`: lo que se pierde en una semana sin correr. */
export const FAME = { race: [.55, .3, .05, -.1], event: [2.3, 1.3, .3, -.4], cup: [1.1, .5, 0, 0], cls: { P: .75, T: 1.1, X: 1.75 }, up: 5, down: -6, promo: .9, idle: .12, floor: 15 };
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, clamp = v => Math.max(0, Math.min(100, v)), one = v => +v.toFixed(1);
/** Suma o quita fama. Cerca del tope, que depende de la categoría en la que corres, cada punto cuesta mucho más. Devuelve lo que ha cambiado. */
export function gain(C, d) { const was = C.fame, room = M.hueco(was, C.cat); C.fame = one(clamp(was + (d > 0 ? d * room ** 1.25 * (1 + perk(C, 'prensa', 'fama')) : d))); return one(C.fame - was); }
const grade = (place, n) => place === 1 ? 0 : place < 4 ? 1 : place <= n / 2 ? 2 : place > n - 3 && n > 6 ? 3 : -1;
/** Fama por acabar `place` de `n` en una prueba (`race`, `event` o `cup`) de la categoría `cls` y el nivel `lv`. */
export function earn(C, kind, place, n = 12, cls = C.cat, lv = 1) { const g = grade(place, n), d = g < 0 ? 0 : FAME[kind][g]; return gain(C, d > 0 ? d * FAME.cls[cls] / Math.max(1, lv || 1) ** .4 : d); }
/** Un acto con aficionados. Cada uno que haces seguido rinde menos: la gente se cansa de verte (`C.buzz`). `style`: lo vistoso que es tu coche, de 0 a 100; `mult`: lo bien que ha salido (actos.js). */
export const promoOf = (C, style) => (FAME.promo + style / 160) / (1 + (C.buzz || 0));
export function promo(C, style, mult = 1) { const d = gain(C, promoOf(C, style) * mult); C.buzz = one(Math.min(6, (C.buzz || 0) + 1)); return d; }
/** Una semana más: si no has corrido, la gente se olvida un poco de ti. Quien ya era famoso en redes no baja de quince por eso. */
export function week(C, raced) { const low = C.pilot?.from === 'redes' ? FAME.floor : 0, d = raced ? C.fame * .0015 : FAME.idle + C.fame * .006; if (C.fame > low) C.fame = one(Math.max(low, C.fame - d)); C.buzz = one(Math.max(0, (C.buzz || 0) - .3)); }

// ---------- entrevistas ----------
/** C.talk = { q: la que espera respuesta {k: lugar en ASK, l: sitio, p: puesto} o nada; seen: las ya hechas, de la más vieja a la más nueva; at: semana de la última; hits: golpes en el torneo que se está corriendo }. */
export const newTalk = () => ({ q: null, seen: [], at: -9, hits: 0 });
export const cleanTalk = raw => { const T = newTalk(), n = Number.isInteger; if (!raw || typeof raw !== 'object') return T; T.seen = Array.isArray(raw.seen) ? [...new Set(raw.seen.filter(k => n(k) && ASK[k]))] : []; if (n(raw.at)) T.at = raw.at; if (n(raw.hits) && raw.hits > 0) T.hits = Math.min(99, raw.hits); const q = raw.q; if (q && ASK[q.k]) T.q = { k: q.k, l: typeof q.l === 'string' ? q.l.replace(/[<>&"]/g, '').slice(0, 60) : '', p: n(q.p) ? q.p : 0 }; return T; };
const MEDIA = ['Motor Semanal', 'Radio Paddock', 'La Vuelta Rápida', 'Gaceta del Asfalto', 'Canal Curva', 'El Banderazo'];
/** Lo que se puede preguntar además de lo de la semana, según cómo te va. */
const about = C => { const a = C.pilot.age; return ['semana', 'semana', C.deals.length ? 'patro' : 'sinpatro', C.foe && 'foe', a < 22 && 'joven', a > 33 && 'mayor', C.fame > 45 && 'famoso', C.fame < 8 && 'nadie', C.money < 600 && 'pobre'].filter(Boolean); };
/** Elige una pregunta de las situaciones `kinds`, por orden de interés, que no se haya hecho. Si ya se han hecho todas, la más antigua. */
function choose(C, kinds, r) { const seen = C.talk.seen, of = L => ASK.map((q, i) => i).filter(i => L.includes(ASK[i][0]) && (C.model || !/\{c\}/.test(ASK[i].flat().join()))); for (const L of [...kinds.map(k => [k]), about(C)]) { const K = of(L).filter(i => !seen.includes(i)); if (K.length) return K[Math.floor(r * K.length)]; } return seen.find(i => of([...kinds, ...about(C)]).includes(i)) ?? -1; }
/** Puede que la prensa quiera hablar contigo. `ctx`: {kinds: situaciones, l: sitio, p: puesto, odds: probabilidad}. Solo una a la vez, y no dos en la misma semana. */
export function press(C, abs, { kinds = [], l = '', p = 0, odds = .4 }) { const T = C.talk ||= newTalk(); if (!C.pilot || !C.world || T.q || T.at >= abs) return false; const s = C.world.seed % 99991 + abs * 131; if (hash(s, C.races + 3) >= odds) return false; const k = choose(C, kinds, hash(s, C.races + 77)); if (k < 0) return false; T.q = { k, l, p }; T.at = abs; return true; }
/** De qué se habla después de una carrera. */
export function moods(C, place, n, { foe = 0, hits = 0 } = {}) { const g = grade(place, n), res = ['gana', 'podio', 'medio', 'cola'][g < 0 ? 2 : g]; return [hits > 3 && 'choque', place > 1 && foe && C.foe && (place < foe ? 'foeg' : 'foep'), res].filter(Boolean); }
const fill = (C, q, s) => s.replaceAll('{l}', q.l || 'la última carrera').replaceAll('{e}', FOE.foeOf(C)?.l || 'tu rival').replaceAll('{t}', C.pilot.last).replaceAll('{n}', C.pilot.first).replaceAll('{p}', q.p || 1).replaceAll('{k}', M.catOf(C.cat).name).replaceAll('{m}', C.deals[0]?.name || 'Tu patrocinador');
/** La entrevista que espera, lista para enseñar: {who, ask, says: [respuesta]}. `car`: nombre de tu coche. */
export function talk(C, car = 'coche') { const q = C.talk?.q; if (!q || !C.pilot) return null; const [, ask, ...L] = ASK[q.k], f = s => fill(C, q, s).replaceAll('{c}', car); return { who: MEDIA[(q.k * 5 + C.talk.at) % MEDIA.length], ask: f(ask), says: L.map(a => f(a[1])) }; }
/** Qué hace cada tono: probabilidad de caer bien, fama si cae bien y si cae mal, y cuánto enciende a tu rival. Con un buen resultado reciente, presumir funciona mejor; con uno malo, casi nunca. */
const TONES = {
  h: { ok: .78, up: [.5, 1.1], bad: [-.4, 0], foe: -4 }, a: { ok: .5, up: [1.2, 2.4], bad: [-2, -.8], foe: 4 }, p: { ok: .45, up: [1.6, 3], bad: [-2.8, -1.2], foe: 12 }, g: { ok: .62, up: [.9, 1.9], bad: [-1.2, -.3], foe: 0 },
  s: { ok: .68, up: [.6, 1.4], bad: [-.9, -.2], foe: 0 }, x: { ok: .25, up: [.3, .8], bad: [-2.2, -.9], foe: 3 }, d: { ok: .75, up: [.5, 1.2], bad: [-.3, 0], foe: -2 }, c: { ok: .4, up: [.1, .6], bad: [-1, -.3], foe: 2 },
};
const AFTER = {
  h: [['Gusta que no presumas. La gente te ve cercano.', 'Los comentarios son buenos: «Así se habla».', 'Hasta los rivales asienten al leerlo.'], ['Correcto, pero nadie lo recordará mañana.', 'La cadena lo corta a la mitad para meter anuncios.', 'Suena a frase preparada y pasa sin pena ni gloria.']],
  a: [['La frase abre todos los resúmenes. Se te ve con hambre.', 'A la afición le encanta: quiere pilotos así.', 'Los tuyos ya la han puesto en una pancarta.'], ['Te llaman creído en todas las tertulias.', 'La frase no envejece bien: ya circulan bromas.', 'Demasiada confianza para lo que se ha visto en pista.']],
  p: [['Se ha hecho viral. Medio país la repite.', 'Polémica y titulares: hoy se habla de ti en todas partes.', 'Los puristas se escandalizan y la grada se ríe contigo.'], ['Te has pasado. Te piden que rectifiques.', 'La frase cae fatal y pierdes seguidores.', 'Hasta tu equipo cree que sobraba.']],
  g: [['Carcajada general. El vídeo no para de compartirse.', 'La broma funciona y el periodista casi no puede seguir.', 'Tienes gracia, y eso también llena gradas.'], ['Silencio en la sala. No era el día.', 'Nadie pilla la broma, y escrita suena peor.', 'Dicen que no te lo tomas en serio.']],
  s: [['Se agradece oír la verdad por una vez.', 'Tu sinceridad gana a mucha gente.', 'Un piloto que no pone excusas: eso gusta.'], ['Tanta franqueza da munición a los críticos.', 'Titulan con la peor mitad de tu frase.', 'Suena a derrota, y así lo cuentan.']],
  x: [['Algunos te dan la razón, aunque pocos.', 'Se abre un debate y no sales mal parado.', 'Alguien enseña las imágenes, y algo de razón tenías.'], ['Suena a excusa, y así lo titulan.', '«Siempre la culpa es de otro», dicen en la radio.', 'Las repeticiones no te ayudan nada.']],
  d: [['Tu gente se emociona al leerlo.', 'El gesto se comenta más que la carrera.', 'Los tuyos lo enmarcan en el taller.'], ['Bonito, pero no da para un titular.', 'Sale en la página de atrás, al lado del tiempo.', 'Lo leen en tu casa y poco más.']],
  c: [['Pocas palabras. Hay quien lo ve elegante.', 'Tu seriedad da que hablar.', 'Misterio: ahora quieren saber más.'], ['El periodista se va con cara de pocos amigos.', 'Queda antipático en pantalla.', 'Sin respuesta, se inventan el titular.']],
};
const lerp = ([a, b], t) => a + (b - a) * t;
/** Contestas: suma o quita fama, puede picar a tu rival y sale en las noticias. `i`: respuesta elegida. Devuelve {good, d, text, foe, said}. */
export function answer(C, abs, i, car) {
  const T = C.talk, q = T?.q, A = q && ASK[q.k][i + 2]; if (!A) return null; const [tone, raw] = A, K = TONES[tone], kind = ASK[q.k][0], s = C.world.seed % 65521 + q.k * 17 + i * 5 + abs, said = fill(C, q, raw).replaceAll('{c}', car || 'coche');
  const mood = ['a', 'p'].includes(tone) ? { gana: .22, copa: .15, foeg: .18, sube: .15, podio: .05, cola: -.25, baja: -.2, choque: -.12, foep: -.1 }[kind] || 0 : tone === 's' && ['cola', 'baja', 'choque'].includes(kind) ? .12 : tone === 'x' && kind === 'choque' ? .15 : 0;
  const good = hash(s, abs + 11) < K.ok + mood, pull = 1 - .3 * (kind === 'semana' ? 1 : 0), d = gain(C, lerp(good ? K.up : K.bad, hash(s, abs + 29)) * pull), text = AFTER[tone][good ? 0 : 1][Math.floor(hash(s, abs + 53) * 3)];
  if (/^foe/.test(kind) || tone === 'p') RIV.spoken(C, tone); const p = FOE.foeOf(C); let foe = ''; if (p && K.foe && (/^foe/.test(kind) || tone === 'p')) { const was = C.foe.heat; C.foe.heat = Math.max(20, Math.min(100, C.foe.heat + (/^foe/.test(kind) ? K.foe : Math.round(K.foe / 2)))); if (C.foe.heat !== was) foe = C.foe.heat > was ? `${p.l} lo ha leído, y no le ha hecho gracia.` : `${p.l} baja un poco el tono.`; }
  M.report(C.world, abs, 'prensa', `${C.pilot.last}: «${said}»`, text, 'tu'); T.seen = [...T.seen.filter(k => k !== q.k), q.k]; T.q = null; return { good, d, text, foe, said };
}
/** No contestas: no pasa casi nada, pero no gusta. */
export function silent(C, abs) { const T = C.talk, q = T?.q; if (!q) return 0; T.seen = [...T.seen.filter(k => k !== q.k), q.k]; T.q = null; return gain(C, -.4); }
